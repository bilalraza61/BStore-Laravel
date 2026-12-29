<?php

namespace App\Support;

use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Writes panel uploads into the committed part of the public directory.
 *
 * Anything under backend/public is an ordinary tracked file, so artwork a merchant
 * adds through the admin panel travels with the repository and is present for anyone
 * who clones it. That is deliberately not the "public" storage disk: that one is
 * gitignored, so every upload made through the panel would have to be recreated by
 * each person who clones the project.
 *
 * Images are re-encoded as WebP with their alpha channel kept, which matches the
 * format of the committed demo artwork and keeps tracked binaries small. Indexed
 * files are promoted to truecolor first, and a file GD cannot decode is copied
 * through unchanged rather than dropped.
 */
final class CommittedImage
{
    /**
     * Longest side of a stored image, so a 6000-pixel phone photo cannot bloat
     * the repository.
     */
    private const MAX_EDGE = 1400;

    private const QUALITY = 85;

    /**
     * Widths of the smaller copies of each product picture, so a phone does not download
     * the full-size file for a small card. The storefront lists the same widths in
     * COPY_WIDTHS (frontend/src/features/products/images.ts).
     *
     * @var list<int>
     */
    public const WIDTHS = [320, 400, 480, 640, 960];

    private const COPY_QUALITY = 60;

    /**
     * Write `<directory>/<stem>.webp` under the public directory.
     *
     * Returns the root-relative path product_image_url() serves, or null when the
     * write failed. The stem comes from a slug or an existing seeded filename, never
     * from the client, so it cannot carry a path traversal.
     */
    public static function write(UploadedFile $file, string $directory, string $stem): ?string
    {
        $stem = self::safeStem($stem);

        if ($stem === null) {
            return null;
        }

        $directory = trim($directory, '/');
        $disk = Storage::disk('committed');
        $webp = self::toWebp($file);

        if ($webp !== null) {
            $path = $directory . '/' . $stem . '.webp';

            if (! $disk->put($path, $webp)) {
                return null;
            }

            if ($directory === 'products') {
                self::writeCopies('/' . $path);
            }

            return '/' . $path;
        }

        $path = $directory . '/' . $stem . '.' . self::fallbackExtension($file);

        return $disk->put($path, file_get_contents($file->getRealPath())) ? '/' . $path : null;
    }

    /**
     * True when a root-relative path such as /products/a7-iv.webp has its file on
     * the committed disk. A missing one is a listing still waiting for artwork.
     */
    public static function exists(string $rootRelativePath): bool
    {
        return Storage::disk('committed')->exists(ltrim($rootRelativePath, '/'));
    }

    /**
     * Remove a committed file by root-relative path. Callers must be sure the file
     * is panel artwork and not demo art another listing still points at.
     */
    public static function delete(string $rootRelativePath): void
    {
        $path = ltrim($rootRelativePath, '/');

        Storage::disk('committed')->delete([
            $path,
            ...array_map(fn(int $width) => self::copyPath($path, $width), self::WIDTHS),
        ]);
    }

    /**
     * Write the smaller copies of a stored product picture, replacing older ones. A
     * picture that is already smaller than a copy is kept at its own size there, so every
     * width the storefront can ask for exists. False when the picture cannot be read.
     */
    public static function writeCopies(string $rootRelativePath): bool
    {
        $disk = Storage::disk('committed');
        $path = ltrim($rootRelativePath, '/');
        $bytes = $disk->exists($path) ? (string) $disk->get($path) : '';
        $image = $bytes === '' ? false : @imagecreatefromstring($bytes);

        if (! $image instanceof GdImage) {
            return false;
        }

        $image = self::promoteToTruecolor($image);

        foreach (self::WIDTHS as $width) {
            $scale = min(1, $width / imagesx($image));
            $copy = self::encode($scale < 1 ? self::resize($image, $scale) : $image, self::COPY_QUALITY);

            // Re-encoding can come out larger than the original; the smaller file wins.
            if ($copy === null || strlen($copy) >= strlen($bytes)) {
                $copy = $bytes;
            }

            if (! $disk->put(self::copyPath($path, $width), $copy)) {
                return false;
            }
        }

        return true;
    }

    /**
     * products/x.webp at width 320 is products/sizes/320/x.webp.
     */
    private static function copyPath(string $path, int $width): string
    {
        return dirname($path) . '/sizes/' . $width . '/' . basename($path);
    }

    /**
     * A number that changes when a committed picture is replaced, or null when the path
     * is not one. The storefront adds it to the address so browsers can keep the file.
     */
    public static function version(?string $rootRelativePath): ?int
    {
        if ($rootRelativePath === null || ! str_starts_with($rootRelativePath, '/')) {
            return null;
        }

        return @filemtime(Storage::disk('committed')->path(ltrim($rootRelativePath, '/'))) ?: null;
    }

    /**
     * Reject anything that could escape its directory and keep names filesystem-safe.
     *
     * A stem may arrive with the extension still attached - a seeded slot such as
     * /products/a7-iv.webp is addressed by its basename - and re-encoding must not
     * turn it into a7-iv.webp.webp.
     */
    private static function safeStem(string $stem): ?string
    {
        $stem = basename($stem);
        $stem = preg_replace('/\.(webp|png|jpe?g|gif)$/i', '', $stem) ?? '';
        $stem = preg_replace('/[^\p{L}\p{N}._-]+/u', '', $stem) ?? '';

        return $stem !== '' && ! str_starts_with($stem, '.') ? $stem : null;
    }

    /**
     * Extension for the copy-through path, where the image could not be decoded.
     */
    private static function fallbackExtension(UploadedFile $file): string
    {
        return $file->guessExtension() ?: 'img';
    }

    /**
     * Decode, scale down and re-encode as WebP bytes. Null when GD cannot read it.
     */
    private static function toWebp(UploadedFile $file): ?string
    {
        $source = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));

        if (! $source instanceof GdImage) {
            return null;
        }

        return self::encode(self::downscale(self::promoteToTruecolor($source)), self::QUALITY);
    }

    private static function encode(GdImage $image, int $quality): ?string
    {
        imagesavealpha($image, true);

        ob_start();
        // Suppressed on purpose. GD reports some inputs it cannot write with a warning
        // while still returning true, and an uncaught warning becomes a 500 page here
        // instead of the copy-through fallback the caller depends on.
        $written = @imagewebp($image, null, $quality);
        $bytes = (string) ob_get_clean();

        // No imagedestroy(): GdImage is reference counted since PHP 8.0 and the call is
        // a deprecated no-op on 8.5.
        return $written && $bytes !== '' ? $bytes : null;
    }

    /**
     * Turn an indexed image into a truecolor one, in place, and hand it back.
     *
     * A PNG saved with a palette - PNG-8 exports, most screenshots, plenty of
     * downloaded logos - decodes to an indexed GdImage, and imagewebp() refuses those:
     * it warns "Palette image not supported by webp", returns true, and writes nothing
     * at all. Promoting the palette maps its single transparent index onto a real
     * alpha channel, so a cut-out logo survives the re-encode instead of gaining a
     * solid background.
     */
    private static function promoteToTruecolor(GdImage $image): GdImage
    {
        if (! imageistruecolor($image)) {
            imagepalettetotruecolor($image);
        }

        return $image;
    }

    private static function downscale(GdImage $image): GdImage
    {
        $scale = min(1, self::MAX_EDGE / max(imagesx($image), imagesy($image)));

        return $scale >= 1 ? $image : self::resize($image, $scale);
    }

    private static function resize(GdImage $image, float $scale): GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);
        $target = imagecreatetruecolor(max(1, (int) round($width * $scale)), max(1, (int) round($height * $scale)));

        // Blend off and alpha saved, or transparent pixels would be filled in black.
        imagealphablending($target, false);
        imagesavealpha($target, true);
        imagefill($target, 0, 0, imagecolorallocatealpha($target, 0, 0, 0, 127));
        imagecopyresampled($target, $image, 0, 0, 0, 0, imagesx($target), imagesy($target), $width, $height);

        return $target;
    }
}
