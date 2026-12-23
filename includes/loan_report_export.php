<?php
require_once __DIR__ . '/loan_report_currencies.php';
require_once __DIR__ . '/functions/xlsx_export_functions.php';

function loan_exp_comment_text($comment)
{
    $comment = strip_tags(html_entity_decode((string) $comment, ENT_QUOTES, 'UTF-8'));
    return trim(preg_replace('/\s+/', ' ', $comment));
}

// The keys form the allowlist. The two file formats use the same order and values.
function loan_export_columns(bool $documents, bool $direct): array
{
    $columns = [
        'id' => ['ID', 'integer'],
        'person_name' => [ikamy_tr('Name', 'Nom'), 'text'],
        'category' => [ikamy_tr('Category', 'Catégorie'), 'text'],
        'comment' => [ikamy_tr('Comment', 'Commentaire'), 'text'],
        'expense_date' => ['Date', 'date'],
        'currency' => [ikamy_tr('Currency', 'Devise'), 'text'],
        'amount' => [ikamy_tr('Original amount', 'Montant initial'), 'amount'],
        'rate' => [ikamy_tr('CHF rate', 'Taux CHF'), 'rate'],
        'amountCHF' => [ikamy_tr('Amount CHF', 'Montant CHF'), 'amount'],
        'rateUSD' => [$direct ? ikamy_tr('Rate to USD', 'Taux vers USD') : '1 CHF → USD', 'rate'],
        'amountUSD' => [ikamy_tr('Amount USD', 'Montant USD'), 'amount'],
        'rateEUR' => [$direct ? ikamy_tr('Rate to EUR', 'Taux vers EUR') : '1 CHF → EUR', 'rate'],
        'amountEUR' => [ikamy_tr('Amount EUR', 'Montant EUR'), 'amount'],
        'conversion_date' => [ikamy_tr('ECB date', 'Date BCE'), 'date'],
        'deltaUSD' => [ikamy_tr('Difference USD', 'Écart USD'), 'amount'],
        'deltaEUR' => [ikamy_tr('Difference EUR', 'Écart EUR'), 'amount'],
        'cash' => [ikamy_tr('Cash', 'Espèces'), 'text'],
        'expense_type' => ['Type', 'text'],
    ];
    if ($documents) {
        $columns['document'] = [ikamy_tr('Document attached', 'Document joint'), 'text'];
    }
    return $columns;
}

function loan_export_selection(array $available, mixed $keys): array
{
    if (!is_array($keys) || !$keys) {
        return [];
    }
    foreach ($keys as $key) {
        if (!is_string($key) || !isset($available[$key])) {
            return [];
        }
    }
    return array_intersect_key($available, array_flip($keys));
}

function loan_export_request(array $available, bool $hasList): ?array
{
    if (!request_is_post() || !isset($_POST['loan_export'])) {
        return null;
    }
    if (!$hasList || !csrf_token_is_valid('loan_export')) {
        loan_exp_deny_access();
    }
    $format = $_POST['loan_export'];
    $columns = loan_export_selection($available, $_POST['columns'] ?? null);
    if (!in_array($format, ['xlsx', 'pdf'], true) || !$columns) {
        http_response_code(400);
        exit(ikamy_tr('Select a format and at least one column.', 'Choisis un format et au moins une colonne.'));
    }
    return [$format, $columns];
}

function loan_export_values(array $row, array $columns, bool $direct): array
{
    $cells = [];
    foreach ($columns as $key => [$label, $type]) {
        $value = match ($key) {
            'comment' => loan_exp_comment_text($row['comment']),
            'expense_type', 'category' => ikamy_t($row[$key] ?: '—'),
            'cash' => (int) $row['cash'] === 1 ? ikamy_tr('Yes', 'Oui') : ikamy_tr('No', 'Non'),
            'document' => trim((string) $row['document']) !== '' ? ikamy_tr('Yes', 'Oui') : ikamy_tr('No', 'Non'),
            'rateUSD', 'rateEUR' => $row['currency'] === substr($key, 4)
                ? ikamy_tr('Original', 'Origine')
                : loan_report_multiplier($row, substr($key, 4), $direct),
            default => $row[$key],
        };
        if ($type === 'rate' && is_numeric($value)) {
            $value = number_format((float) $value, 6, '.', '');
        }
        $cells[] = $value;
    }
    return $cells;
}

function loan_export_pdf(string $title, array $columns, array $rows, bool $direct): string
{
    $wide = count($columns) > 11;
    $pdf = new \Mpdf\Mpdf([
        'tempDir' => sys_get_temp_dir() . '/ikamy-loan-pdf',
        'format' => $wide ? 'A3-L' : (count($columns) > 6 ? 'A4-L' : 'A4'),
        'margin_left' => 10, 'margin_right' => 10, 'margin_top' => 17, 'margin_bottom' => 16,
        'default_font' => 'dejavusans',
    ]);
    $pdf->SetTitle($title);
    $pdf->SetHTMLHeader('<div style="color:#175b65;font-size:10pt;font-weight:bold">' . h($title) . '</div>');
    $pdf->SetHTMLFooter('<div style="color:#52677c;text-align:right;font-size:8pt">iKamy &nbsp; · &nbsp; '
        . date('d.m.Y') . ' &nbsp; · &nbsp; {PAGENO} / {nbpg}</div>');
    $pdf->WriteHTML('table{border-collapse:collapse;width:100%;font-size:9pt;color:#192f43}
        th,td{padding:5pt 4pt;border-bottom:0.5pt solid #dae4eb;vertical-align:middle}
        th{background-color:#164b5b;color:#fff;text-align:left}
        .alt td{background-color:#edf5f7}.num{text-align:right;white-space:nowrap}
        .date{white-space:nowrap}', \Mpdf\HTMLParserMode::HEADER_CSS);
    $head = '<table><thead><tr>';
    foreach ($columns as $key => [$label]) {
        $width = $key === 'comment' && count($columns) > 2 ? ' width="' . ($wide ? '16%' : '40%') . '"' : '';
        $head .= '<th' . $width . '>' . h($label) . '</th>';
    }
    $head .= '</tr></thead><tbody>';
    $types = array_column($columns, 1);
    // Bound mPDF's per-table parser and memory costs for long result sets.
    foreach (array_chunk($rows, 80) as $batchIndex => $batch) {
        if ($batchIndex > 0) {
            $pdf->AddPage();
        }
        $html = $head;
        foreach ($batch as $index => $row) {
            $html .= $index % 2 ? '<tr class="alt">' : '<tr>';
            foreach (loan_export_values($row, $columns, $direct) as $i => $value) {
                $type = $types[$i];
                $class = in_array($type, ['amount', 'rate', 'integer'], true) ? 'num' : $type;
                $text = match (true) {
                    $value === null => '—',
                    $type === 'date' => date('d.m.Y', strtotime($value)),
                    $type === 'amount' => number_format((float) $value, 2),
                    default => (string) $value,
                };
                $html .= '<td class="' . $class . '">' . h($text) . '</td>';
            }
            $html .= '</tr>';
        }
        $pdf->WriteHTML($html . '</tbody></table>', \Mpdf\HTMLParserMode::HTML_BODY);
    }
    return $pdf->Output('', \Mpdf\Output\Destination::STRING_RETURN);
}

function loan_export_file(string $format, array $columns, array $rows, bool $direct, array $summary): string
{
    $entries = count($rows) === 1 ? ikamy_tr('1 entry', '1 écriture') : count($rows) . ikamy_tr(' entries', ' écritures');
    $title = ikamy_tr('Loan report', 'Prêts et dépenses') . ' · ' . $entries
        . ' · ' . ($direct ? ikamy_tr('Direct ECB', 'BCE directe') : 'Via CHF');
    if ($summary['provisional_count']) {
        $title .= ikamy_tr(' · Provisional rates', ' · Taux provisoires');
    }
    if ($summary['invalid_rate_count']) {
        $title .= ikamy_tr(' · Check rates', ' · Taux à vérifier');
    }
    if ($format === 'pdf') {
        return loan_export_pdf($title, $columns, $rows, $direct);
    }
    $data = [array_column($columns, 0)];
    foreach ($rows as $row) {
        $data[] = loan_export_values($row, $columns, $direct);
    }
    return ikamy_xlsx_build($title, $data, array_column($columns, 1));
}

function loan_export_download(array $request, array $rows, bool $direct, array $summary): never
{
    [$format, $columns] = $request;
    if (!$rows) {
        http_response_code(400);
        exit(ikamy_tr('No entries to export.', 'Aucune écriture à exporter.'));
    }
    try {
        $file = loan_export_file($format, $columns, $rows, $direct, $summary);
    } catch (Throwable $error) {
        error_log('Loan export failed: ' . $error->getMessage());
        http_response_code(500);
        exit(ikamy_tr('Export failed. Please retry.', 'Échec de l’export. Réessaie.'));
    }
    while (ob_get_level()) {
        ob_end_clean();
    }
    $mime = $format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    header('Content-Type: ' . $mime);
    header('Content-Disposition: attachment; filename="ikamy-loans-' . date('Y-m-d') . '.' . $format . '"');
    header('Cache-Control: private, no-store');
    header('Content-Length: ' . strlen($file));
    echo $file;
    exit;
}
