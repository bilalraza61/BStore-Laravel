<?php

namespace App\Console\Commands;

use App\Support\CommittedImage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

/**
 * Writes the smaller copies of every product picture in public/products.
 *
 * Uploads through the admin panel get their copies on their own. This is for pictures
 * that were added to the folder by hand.
 */
class BuildImageSizes extends Command
{
    protected $signature = 'images:sizes';

    protected $description = 'Write the smaller copies of every product picture';

    public function handle(): int
    {
        $failed = 0;
        $written = 0;

        foreach (Storage::disk('committed')->files('products') as $path) {
            if (! str_ends_with($path, '.webp')) {
                continue;
            }

            if (CommittedImage::writeCopies('/' . $path)) {
                $written++;
            } else {
                $failed++;
                $this->warn("Could not read {$path}.");
            }
        }

        $this->line("Wrote the smaller copies of {$written} pictures.");

        return $failed === 0 ? self::SUCCESS : self::FAILURE;
    }
}
