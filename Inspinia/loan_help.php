<?php
require_once __DIR__ . '/../includes/initialize.php';
$session->confirmation_protected_page();
require_once LIB_PATH . '/loan_exp_people.php';

// Administrators see the same guide and account list as Caroline.
$preview = User::is_admin();
if (!$preview && !User::is_caroline_only()) {
    loan_exp_deny_access();
}
$hiddenAccounts = [];
if ($preview) {
    $people = MyExpensePerson::find_all();
    $access = loan_exp_permissions_for($people, 'carolinefdm');
    foreach ($people as $person) {
        if ((int) $person->close_person !== 0) {
            $hiddenAccounts[(int) $person->id] = true;
        }
    }
} else {
    $access = loan_exp_permissions();
}
if (!loan_exp_has_delegated_access($access)) {
    loan_exp_deny_access();
}
header('Cache-Control: private, no-store');

$public = ($_GET['from'] ?? '') === 'public';
$report = $public ? '/public/loan_expense.php' : '/Inspinia/loan_exp.php';
$writable = $access['form'];
$accounts = $writable + $access['read'];
$single = count($writable) === 1 ? reset($writable) : null;
// An admin's single-account picker redirects away from hidden accounts.
// The existing custom selection can display them without changing visibility.
$accountLinks = [];
foreach ($accounts as $id => $account) {
    $selection = isset($hiddenAccounts[$id])
        ? ['person_id' => 'selected', 'person_ids' => [(int) $id]]
        : ['person_id' => (int) $id];
    $accountLinks[$id] = isset($access['read'][$id]) ? $report . '?' . http_build_query($selection) : $report;
}
$title = ikamy_tr('Loans and repayments', 'Prêts et remboursements');
?>
<!doctype html>
<html lang="<?php echo ikamy_ui_language(); ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?php echo ikamy_te('Help') . ' · ' . $title; ?> | iKamy</title>
    <link rel="stylesheet" href="/public/css/ui-language.css">
    <link rel="stylesheet" href="/Inspinia/css/loan_help.css?v=<?php echo filemtime(__DIR__ . '/css/loan_help.css'); ?>">
</head>
<body>
<header>
    <div class="wrap top">
        <a href="<?php echo $report; ?>" class="brand">
            <img src="<?php echo h(IKAMY_LOGO_NAV_URL); ?>" alt="iKamy" height="32">
            <span><?php echo ikamy_tr('Loan help', 'Aide aux prêts'); ?></span>
        </a>
        <?php include LIB_PATH . '/ui_language_menu.php'; ?>
    </div>
</header>
<main class="wrap">
    <?php if ($preview) { ?>
        <p class="preview"><?php echo ikamy_tr('Admin preview · Caroline’s guide', 'Aperçu administrateur · Guide de Caroline'); ?></p>
    <?php } ?>
    <h1><?php echo $title; ?></h1>
    <?php if ($single) { ?>
        <p class="lead"><?php echo ikamy_tr('Caroline, you can only add entries to', 'Caroline, tu peux ajouter des opérations uniquement sur'); ?>
            <strong><?php echo h($single['person_name']); ?></strong>.</p>
    <?php } ?>

    <nav aria-label="<?php echo ikamy_tr('Open an account', 'Ouvrir un compte'); ?>" class="accounts">
        <?php foreach ($accounts as $id => $account) {
            $canWrite = isset($writable[$id]);
            $rights = !$canWrite ? ikamy_tr('View only', 'Consultation seule')
                : (isset($access['read'][$id]) ? ikamy_tr('View and add', 'Consulter et ajouter') : ikamy_tr('Add entries', 'Ajouter des opérations'));
            ?>
            <a class="account<?php echo $canWrite ? ' write' : ''; ?>" href="<?php echo h($accountLinks[$id]); ?>">
                <span><strong><?php echo h($account['person_name']); ?></strong><small><?php echo $rights; ?></small></span>
                <span class="arrow" aria-hidden="true">→</span>
            </a>
        <?php } ?>
    </nav>

    <ol class="steps">
        <?php if ($access['read']) { ?>
        <li>
            <h2><?php echo ikamy_tr('View transactions', 'Voir les opérations'); ?></h2>
            <p><?php echo ikamy_tr('Tap an account above or, from the Inspinia home page, choose', 'Appuie sur un compte ci-dessus ou, depuis l’accueil d’Inspinia, choisis'); ?>
                <strong><?php echo ikamy_te('Loan'); ?> → <?php echo ikamy_te('Loan'); ?></strong>.</p>
            <p><?php echo ikamy_tr('To switch accounts, open', 'Pour changer de compte, ouvre'); ?> <strong><?php echo ikamy_te('People'); ?></strong>.
                <?php echo ikamy_tr('On your phone, swipe left on the table to see the amounts.', 'Sur téléphone, fais glisser le tableau vers la gauche pour voir les montants.'); ?></p>
        </li>
        <?php } ?>
        <?php if ($writable) { ?>
        <li>
            <h2><?php echo ikamy_te('Add entry'); ?></h2>
            <p><?php echo ikamy_tr('Tap', 'Appuie sur'); ?>
                <span class="plus" role="img" aria-label="<?php echo ikamy_tr('the plus button', 'le bouton plus'); ?>">+</span>
                <?php echo ikamy_tr('at the bottom right. Check', 'en bas à droite. Vérifie le champ'); ?>
                <strong><?php echo ikamy_te('Person'); ?></strong><?php if ($single) { ?>
                (<?php echo h($single['person_name']); ?>)<?php } ?>.</p>
            <p><?php echo ikamy_tr('Enter a positive amount. Check the date and currency', 'Saisis un montant positif. Vérifie la date et la devise'); ?><?php
                if ($single) echo ' (' . h($single['default_currency']) . ikamy_tr(' by default', ' par défaut') . ')';
            ?>. <?php echo ikamy_tr('The exchange rate is filled in automatically.', 'Le taux de change se remplit automatiquement.'); ?></p>
            <p><?php echo ikamy_tr('Choose the', 'Choisis le'); ?> <strong><?php echo ikamy_te('Entry type'); ?></strong>.</p>
            <dl class="types">
                <div><dt><?php echo ikamy_tr('Loan', 'Prêt'); ?></dt><dd><?php echo ikamy_tr('Money lent.', 'Pour une avance d’argent.'); ?></dd></div>
                <div><dt><?php echo ikamy_tr('Repayment', 'Remboursement'); ?></dt><dd><?php echo ikamy_tr('Money paid back, in full or in part.', 'Pour une somme rendue en tout ou en partie.'); ?></dd></div>
            </dl>
            <p class="example"><?php echo ikamy_tr('For a $50 repayment, enter', 'Pour un remboursement de 50 dollars, saisis'); ?>
                <strong>50</strong> <?php echo ikamy_tr('in USD and choose', 'en USD et choisis'); ?>
                <strong><?php echo ikamy_tr('Repayment', 'Remboursement'); ?></strong>.
                <?php echo ikamy_tr('The minus sign is added automatically.', 'Le signe moins s’ajoute tout seul.'); ?></p>
        </li>
        <li>
            <h2><?php echo ikamy_tr('Save and check', 'Enregistrer et vérifier'); ?></h2>
            <p><?php echo ikamy_tr('For a cash payment, select', 'Pour un paiement en liquide, choisis'); ?>
                <strong><?php echo ikamy_te('Cash'); ?> → <?php echo ikamy_te('Yes'); ?></strong>.
                <?php echo ikamy_tr('You can add a comment.', 'Tu peux ajouter un commentaire.'); ?></p>
            <p><?php echo ikamy_tr('Tap', 'Appuie une seule fois sur'); ?> <strong><?php echo ikamy_te('Save entry'); ?></strong>
                <?php echo ikamy_tr('once and wait for', 'et attends le message'); ?> <strong>« <?php echo ikamy_te('Expense item created.'); ?> »</strong></p>
        </li>
        <?php } ?>
    </ol>

    <?php if ($single && $single['allow_edit_delete']) { ?>
        <details>
            <summary><?php echo ikamy_tr('How do I correct a mistake?', 'Comment corriger une erreur ?'); ?></summary>
            <p><?php echo ikamy_tr('On', 'Sur'); ?> <strong><?php echo h($single['person_name']); ?></strong>,
                <?php echo ikamy_tr('find your entry. At the right end of its row, choose', 'retrouve ton opération. À droite de la ligne, choisis'); ?>
                <strong><?php echo ikamy_te('Edit'); ?></strong> <?php echo ikamy_tr('or', 'ou'); ?> <strong><?php echo ikamy_te('Delete'); ?></strong>.
                <?php echo ikamy_tr('These buttons appear only for your own entries.', 'Ces boutons apparaissent uniquement pour tes propres saisies.'); ?></p>
        </details>
    <?php } ?>
    <?php if ($access['read']) { ?>
        <details>
            <summary><?php echo ikamy_tr('Can’t find a transaction?', 'Tu ne retrouves pas une opération ?'); ?></summary>
            <p><?php echo ikamy_tr('Check the account under', 'Vérifie le compte choisi dans'); ?> <strong><?php echo ikamy_te('People'); ?></strong>,
                <?php echo ikamy_tr('then tap', 'puis appuie sur'); ?> <strong><?php echo ikamy_te('Clear filters'); ?></strong>.
                <?php echo ikamy_tr('Search for the amount or a word from the comment before entering it again.', 'Recherche le montant ou un mot du commentaire avant de la saisir à nouveau.'); ?></p>
        </details>
        <details>
            <summary><?php echo ikamy_tr('How do I show USD or EUR?', 'Comment afficher les USD ou les EUR ?'); ?></summary>
            <p><?php echo ikamy_tr('Under Display currencies, tick USD or EUR. To see dollars only, tick USD first, then untick CHF. The original amount stays the same.', 'Dans Devises affichées, coche USD ou EUR. Pour afficher uniquement les dollars, coche d’abord USD, puis décoche CHF. Le montant d’origine reste inchangé.'); ?></p>
        </details>
    <?php } ?>
    <details>
        <summary><?php echo ikamy_tr('How do I sign in again?', 'Comment me reconnecter ?'); ?></summary>
        <p><?php echo ikamy_tr('Open iKamy, choose Login, enter your username and password and sign in. On a phone, open the ☰ menu first.', 'Ouvre iKamy, choisis Connexion, saisis ton identifiant et ton mot de passe, puis valide. Sur téléphone, ouvre d’abord le menu ☰.'); ?></p>
        <p><?php echo ikamy_tr('In Inspinia, choose', 'Dans Inspinia, choisis'); ?>
            <strong><?php echo ikamy_te('Loan'); ?> → <?php echo ikamy_te('Help'); ?></strong>.
            <?php echo ikamy_tr('You can also bookmark this page.', 'Tu peux aussi ajouter cette page à tes favoris.'); ?></p>
    </details>
    <a class="back" href="<?php echo h($single ? $accountLinks[$single['id']] : $report); ?>">
        <?php echo $single ? ikamy_tr('Open ', 'Ouvrir ') . h($single['person_name']) : ikamy_tr('Open the report', 'Ouvrir le rapport'); ?> <span aria-hidden="true">→</span>
    </a>
</main>
</body>
</html>
