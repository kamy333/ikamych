<?php
require_once dirname(__DIR__) . '/includes/ui_language.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
echo json_encode(['language' => ikamy_ui_language()]);
