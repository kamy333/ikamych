<?php
// The signed-in account menu and the update check use the same file list.
function ikamy_app_build(): array
{
    $files = ['app-refresh.js', 'app-version.php', 'service-worker.js', 'public/manifest.webmanifest',
        'public/index.php', 'public/offline.html', 'jeux/.htaccess'];
    foreach (['public/layouts/*.php', 'public/css/*.css', 'public/myjs/*.js',
              'includes/game_views/*.php', 'includes/Game*.php',
              'jeux/*.*', 'jeux/*/*.*'] as $pattern) {
        foreach (glob(__DIR__ . '/' . $pattern) ?: [] as $path) {
            if (preg_match('/\.(php|html|js|mjs|css|json|txt|gz|woff2?|svg|png|jpe?g|webp|avif|mp3|wav|ogg|mp4|webm|wasm)$/iD', $path)) {
                $files[] = substr($path, strlen(__DIR__) + 1);
            }
        }
    }
    $hash = hash_init('sha256');
    $lastChange = 0;
    foreach ($files as $name) {
        $stat = @stat(__DIR__ . '/' . $name);
        if (!$stat) continue;
        $lastChange = max($lastChange, $stat['mtime']);
        hash_update($hash, $name . ':' . $stat['mtime'] . ':' . $stat['size'] . "\n");
    }
    $version = hash_final($hash);
    $date = (new DateTimeImmutable('@' . $lastChange))->setTimezone(new DateTimeZone('Europe/Zurich'));
    return [
        'version' => $version,
        'label' => $date->format('Y.m.d') . '-' . strtoupper(substr($version, 0, 4)),
    ];
}

function ikamy_app_version(): string
{
    return ikamy_app_build()['version'];
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode(['version' => ikamy_app_version()]);
}
