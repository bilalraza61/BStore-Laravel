<?php

/*
 * Router for `php artisan serve`, which picks this file up by name.
 *
 * PHP's built-in server sends public files without any cache rule, so a browser asks
 * for every product picture again on every visit. This gives pictures the same rules
 * public/.htaccess sets on Apache, and leaves everything else to Laravel's own router.
 */

$path = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '');
$types = ['webp' => 'image/webp', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'gif' => 'image/gif'];

if (preg_match('#^/(?:products|categories|brands)/.+\.(webp|png|jpe?g|gif)$#i', $path, $match)) {
    $root = realpath(getcwd());
    $file = realpath($root . $path);

    if ($file !== false && is_file($file) && str_starts_with($file, $root . DIRECTORY_SEPARATOR)) {
        $modified = filemtime($file);
        $etag = '"' . dechex($modified) . '-' . dechex(filesize($file)) . '"';

        // An address with ?v= changes whenever its file does, so it can be kept for good.
        header('Cache-Control: ' . (isset($_GET['v']) ? 'public, max-age=31536000, immutable' : 'public, max-age=86400'));
        header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $modified) . ' GMT');
        header('ETag: ' . $etag);

        if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
            http_response_code(304);

            return true;
        }

        header('Content-Type: ' . $types[strtolower($match[1])]);
        header('Content-Length: ' . filesize($file));

        if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') {
            readfile($file);
        }

        return true;
    }
}

return require __DIR__ . '/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php';
