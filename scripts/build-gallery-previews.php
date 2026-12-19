<?php
// Run with "php scripts/build-gallery-previews.php" while ikamy.local is running.
// Publish only the generated Inspinia/img/gallery-previews directory with the gallery code.
// The source photographs and the previews stay out of Git.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
define('SITE_ROOT', dirname(__DIR__));
define('DS', DIRECTORY_SEPARATOR);
require_once SITE_ROOT . '/includes/functions/functions.php';

if (!function_exists('imagewebp') || !function_exists('exif_read_data')) {
    throw new RuntimeException('Enable GD with WebP and EXIF to build the previews.');
}

// Only use the images rendered to anonymous visitors. Never walk private album folders.
function publicGalleryImages(): array
{
    $images = [];
    $pages = array_merge([SITE_ROOT . '/Inspinia/index.php'], glob(SITE_ROOT . '/Inspinia/index_gallery*.php'));
    foreach ($pages as $page) {
        $url = 'http://ikamy.local/Inspinia/' . basename($page);
        $request = curl_init($url);
        curl_setopt_array($request, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20,
            CURLOPT_PROXY => '', CURLOPT_RESOLVE => ['ikamy.local:80:127.0.0.1']]);
        $response = curl_exec($request);
        $status = curl_getinfo($request, CURLINFO_HTTP_CODE);
        if (in_array($status, [301, 302, 303, 307, 308, 401, 403], true)) {
            continue;
        }
        if ($status !== 200 || !$response || preg_match('/Fatal error|Parse error|Uncaught Error/i', $response)) {
            throw new RuntimeException("Cannot load $url (HTTP $status)");
        }
        $dom = new DOMDocument();
        $dom->loadHTML($response, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        foreach ((new DOMXPath($dom))->query('//img[@data-gallery-preview]') as $img) {
            $kind = $img->getAttribute('data-gallery-preview');
            $photo = rawurldecode($img->getAttribute('src'));
            if (!in_array($kind, ['slide', 'thumb', 'portrait', 'feature'], true)
                || !preg_match('~^/Inspinia/(?:img/|papa/assets/img/photos/).+\.(jpe?g|png)$~iD', $photo)
                || in_array('..', explode('/', $photo), true) || str_contains($photo, '\\')
                || !is_file(SITE_ROOT . $photo)) {
                throw new RuntimeException("Invalid image reference in $url");
            }
            $images[$photo][$kind] = true;
        }
    }
    if (!$images) {
        throw new RuntimeException('No gallery photos found at ikamy.local.');
    }
    return $images;
}

// Three historical .png scans are actually TIFF. Decode them locally with
// Windows' image codecs, never sending filenames to a shell command parser.
function loadGalleryTiff(string $source): GdImage
{
    $decode = <<<'POWERSHELL'
Add-Type -AssemblyName System.Drawing
$image = [System.Drawing.Image]::FromFile([Console]::ReadLine())
try {
    $buffer = New-Object System.IO.MemoryStream
    $image.Save($buffer, [System.Drawing.Imaging.ImageFormat]::Png)
    $buffer.Position = 0
    $buffer.CopyTo([Console]::OpenStandardOutput())
} finally {
    $image.Dispose()
}
POWERSHELL;
    $process = proc_open(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', $decode],
        [['pipe', 'r'], ['pipe', 'w'], STDERR], $pipes);
    if (!$process) {
        throw new RuntimeException('The TIFF scans require Windows PowerShell and System.Drawing.');
    }
    fwrite($pipes[0], $source . "\n");
    fclose($pipes[0]);
    $bytes = stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    if (proc_close($process) !== 0 || !($image = imagecreatefromstring($bytes))) {
        throw new RuntimeException('Cannot decode TIFF scan.');
    }
    return $image;
}

function writePreview(GdImage $image, int $orientation, string $kind, string $target): void
{
    $w = imagesx($image);
    $h = imagesy($image);
    $scale = $kind === 'full' ? 1 : min(1, (match ($kind) { 'slide' => 1080, 'feature' => 720, default => 360 }) / max($w, $h));
    $width = max(1, (int) round($w * $scale));
    $height = max(1, (int) round($h * $scale));
    $preview = imagecreatetruecolor($width, $height);
    imagealphablending($preview, false);
    imagesavealpha($preview, true);
    imagecopyresampled($preview, $image, 0, 0, 0, 0, $width, $height, $w, $h);
    if (in_array($orientation, [2, 5, 7], true)) {
        imageflip($preview, IMG_FLIP_HORIZONTAL);
    } elseif ($orientation === 4) {
        imageflip($preview, IMG_FLIP_VERTICAL);
    }
    $angle = match ($orientation) {
        3 => 180, 5, 8 => 90, 6, 7 => -90, default => 0
    };
    if ($angle) {
        $preview = imagerotate($preview, $angle, 0);
    }
    $temp = $target . '.tmp';
    try {
        if (!imagewebp($preview, $temp, match ($kind) { 'slide' => 81, 'full' => 86, default => 76 })
            || !filesize($temp) || !imagecreatefromwebp($temp) || !rename($temp, $target)) {
            throw new RuntimeException("Failed to write $target");
        }
    } finally {
        if (is_file($temp)) {
            unlink($temp);
        }
    }
}

$images = publicGalleryImages();
$dir = SITE_ROOT . '/Inspinia/img/gallery-previews';
if (!is_dir($dir) && !mkdir($dir, 0755)) {
    throw new RuntimeException('Cannot create preview directory.');
}
$built = $count = $bytes = 0;
foreach ($images as $photo => $kinds) {
    $source = SITE_ROOT . $photo;
    $image = null;
    $type = exif_imagetype($source);
    if (in_array($type, [IMAGETYPE_TIFF_II, IMAGETYPE_TIFF_MM], true)) {
        $kinds['full'] = true;
    }
    foreach ($kinds as $kind => $_) {
        $target = SITE_ROOT . ikamy_gallery_preview_path($photo, $kind);
        if (!is_file($target) || filemtime($target) < filemtime($source) || in_array('--force', $argv, true)) {
            if ($image === null) {
                $image = match ($type) {
                    IMAGETYPE_PNG => imagecreatefrompng($source),
                    IMAGETYPE_JPEG => imagecreatefromjpeg($source),
                    IMAGETYPE_TIFF_II, IMAGETYPE_TIFF_MM => loadGalleryTiff($source),
                    default => throw new RuntimeException('Unsupported image format.')
                };
                $orientation = $type === IMAGETYPE_PNG ? 1 : (int) (@exif_read_data($source, 'IFD0', true)['IFD0']['Orientation'] ?? 1);
            }
            writePreview($image, $orientation, $kind, $target);
            ++$built;
        }
        $bytes += filesize($target);
        ++$count;
    }
}
printf("%d public photos, %d previews (%.2f MB), %d generated.\n", count($images), $count, $bytes / 1000000, $built);
