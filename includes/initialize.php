<?php
require_once __DIR__ . '/ui_language.php';

//require_once("functions.php");
//require_once("session.php");
//require_once("database.php");
//require_once("user.php");


// Define the core paths
// Define them as absolute paths to make sure that require_once works as expected

// DIRECTORY_SEPARATOR is a PHP pre-defined constant
// (\ for Windows, / for Unix)

/** @noinspection PhpExpressionResultUnusedInspection */
defined('DS') ? null : define('DS', DIRECTORY_SEPARATOR);
$site_scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
defined('SITE_URL') ? null : define("SITE_URL", $site_scheme . "://" . $_SERVER['SERVER_NAME']);
defined('SITE_ROOT') ? null : define('SITE_ROOT', realpath(dirname(__FILE__) . DS . ".." . DS));
//defined('MY_URL_PUBLIC') ? null : define('MY_URL_PUBLIC', SITE_URL . '/ikamych/public/');
//defined('MY_URL_ADMIN') ? null : define('MY_URL_ADMIN',MY_URL_PUBLIC.'admin/');

defined('MY_URL_PUBLIC') ? null : define('MY_URL_PUBLIC', SITE_URL . '/public/');
defined('MY_URL_ADMIN') ? null : define('MY_URL_ADMIN', MY_URL_PUBLIC . 'admin/');


//----------------------------------------DELETE----------------------------------
$server_name = $_SERVER['SERVER_NAME'] ?? 'ikamy.ch';
$server_local_names = ["localhost", "127.0.0.1", "::1", "ikamy.local", "ikamy.localhost"];
//$server_phpstorm = "PhpStorm 8.0.3";
$server_phpstorm = "PhpStorm 2023.3.3";

if (in_array($server_name, $server_local_names, true) || $server_name === $server_phpstorm) {

    defined('SESSION_PATH') ? null : define('SESSION_PATH', 'C:' . DS . 'xampp' . DS . 'tmp' . DS . 'session_kamy');

//    defined('MY_URL_PUBLIC') ? null : define('MY_URL_PUBLIC','http://localhost/rajah_production/public/');
//    defined('MY_URL_ADMIN') ? null : define('MY_URL_ADMIN',MY_URL_PUBLIC.'admin/');

} else {
//            defined('SITE_ROOT') ? null : define('SITE_ROOT', DS . 'home' . DS . 'www' . DS . '1fe720ae68582bc8524d72e4d0afafcb' . DS . 'web');
//
    defined('SESSION_PATH') ? null : define('SESSION_PATH', DS . 'home' . DS . 'client' . DS . 'deb3c60f593dc39b840d3285ba2d7b42' . DS . 'tmp');

//        deb3c60f593dc39b840d3285ba2d7b42
//            defined('MY_URL_PUBLIC') ? null : define('MY_URL_PUBLIC','http://www.ikamy.ch/public/');
//            defined('MY_URL_ADMIN') ? null : define('MY_URL_ADMIN',MY_URL_PUBLIC.'admin/');

}

//----------------------------------------DELETE----------------------------------


defined('HEADERPUBLIC') ? null : define('HEADERPUBLIC', SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "header.php");
defined('NAVPUBLIC') ? null : define('NAVPUBLIC', SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "nav.php");
defined('FOOTERPUBLIC') ? null : define('FOOTERPUBLIC', SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "footer.php");


defined('BR') ? null : define('BR', '<br>');

defined('LIB_PATH') ? null : define('LIB_PATH', SITE_ROOT . DS . 'includes');
defined('LIB_PATH_VENDOR') ? null : define('LIB_PATH_VENDOR', SITE_ROOT . DS . 'vendor');

defined('PATH_UPLOAD') ? null : define('PATH_UPLOAD', SITE_ROOT . DS . 'uploads');
defined('PATH_USER_IMG') ? null : define('PATH_USER_IMG', SITE_ROOT . DS . 'user_img');


defined('CONFIG_HEADER') ? null : define('CONFIG_HEADER', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'config_header.php');
defined('HEADER') ? null : define('HEADER', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'header.php');
defined('HEADER_PUBLIC') ? null : define('HEADER_PUBLIC', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'header_public.php');
defined('HEADER_CANVAS') ? null : define('HEADER_CANVAS', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'header_canvas.php');

defined('FOOTER') ? null : define('FOOTER', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'footer.php');
defined('FOOTER_PUBLIC') ? null : define('FOOTER_PUBLIC', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'footer_public.php');

defined('NAV') ? null : define('NAV', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'nav.php');
defined('NAV_PUBLIC') ? null : define('NAV_PUBLIC', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'nav_public.php');
defined('NAV_CANVAS') ? null : define('NAV_CANVAS', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'nav_canvas.php');

defined('SIDEBAR') ? null : define('SIDEBAR', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'sidebar.php');
defined('SIDEBAR_CANVAS') ? null : define('SIDEBAR_CANVAS', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'sidebar_canvas.php');
defined('TABLE_MANAGE') ? null : define('TABLE_MANAGE', SITE_ROOT . DS . 'Inspinia' . DS . 'layouts' . DS . 'table_manage.php');


//include(SITE_ROOT.DS.'Inspinia'.DS.'layouts'.DS."footer.php")


$logo_nav_file = SITE_ROOT . DS . 'public' . DS . 'img' . DS . 'logo' . DS . 'ikamy-logo-blue-1.png';
$logo_nav_square_file = SITE_ROOT . DS . 'public' . DS . 'img' . DS . 'logo' . DS . 'logo square blue.png';
$logo_nav_version = is_file($logo_nav_file) ? (string)filemtime($logo_nav_file) : '1';
$logo_nav_square_version = is_file($logo_nav_square_file) ? (string)filemtime($logo_nav_square_file) : '1';

defined('IKAMY_LOGO_NAV_URL') ? null : define('IKAMY_LOGO_NAV_URL', MY_URL_PUBLIC . 'img/logo/ikamy-logo-blue-1.png?v=' . $logo_nav_version);
defined('IKAMY_LOGO_NAV_COMPACT_URL') ? null : define('IKAMY_LOGO_NAV_COMPACT_URL', MY_URL_PUBLIC . 'img/logo/logo%20square%20blue.png?v=' . $logo_nav_square_version);
defined('IKAMY_LOGO_LOGIN_URL') ? null : define('IKAMY_LOGO_LOGIN_URL', IKAMY_LOGO_NAV_URL);

$logo = "<picture class='ikamy-logo-picture'><source media='(max-width: 1100px)' srcset='" . IKAMY_LOGO_NAV_COMPACT_URL . "'><img class='ikamy-logo-inline' src='" . IKAMY_LOGO_NAV_URL . "' alt='ikamy.ch' style='display:inline-block;height:32px;width:auto;max-width:none;vertical-align:middle;margin-top:0;'></picture>";
$logo2 = $logo;
defined('LOGO') ? null : define("LOGO", $logo);
defined('LOGO2') ? null : define("LOGO2", $logo2);


// load config file first
//require_once(LIB_PATH.DS.'config.php');

// load basic functions next so that everything after can use them
require_once(LIB_PATH . DS . 'functions' . DS . 'functions.php');
require_once(LIB_PATH . DS . 'functions' . DS . 'functions2.php');
require_once(LIB_PATH . DS . 'functions' . DS . 'functions3.php');


// load core objects
require_once(LIB_PATH . DS . 'session.php');
//require_once(LIB_PATH.DS.'functions_security.php');

//put functions
require_once(LIB_PATH . DS . 'functions' . DS . "security_csrf_token_functions.php");
require_once(LIB_PATH . DS . 'functions' . DS . "security_request_forgery_functions.php");
require_once(LIB_PATH . DS . 'functions' . DS . "security_crypto_functions.php");
require_once(LIB_PATH . DS . 'functions' . DS . "security_allowed_get.php");
require_once(LIB_PATH . DS . 'functions' . DS . "reset_token_functions.php");

//require_once(LIB_PATH.DS . "function_links.php"); //todo clean up and move to function


require_once(LIB_PATH . DS . 'config_loader.php');


require LIB_PATH_VENDOR . DS . 'autoload.php';



//$IS_TEST_NO_DB = true;

if (isset($IS_PRODUCTION) && $IS_PRODUCTION==false) {
    $database = false;
} else {
    $use_database_mysqli = false;

    require_once(LIB_PATH . DS . 'MyClasses.php');

    if ($use_database_mysqli) {
        require_once(LIB_PATH . DS . 'database_mysqli.php');
    } else {
        require_once(LIB_PATH . DS . 'database.php');
    }
}






require_once(LIB_PATH . DS . 'database_object.php');
require_once(LIB_PATH . DS . 'pagination.php');
require_once(LIB_PATH . DS . 'paginator.class.php');

require_once(LIB_PATH . DS . 'Form.php');
require_once(LIB_PATH . DS . 'FormInspinia.php');
require_once(LIB_PATH . DS . 'FormValidation.php');
require_once(LIB_PATH . DS . 'Table.php');
require_once(LIB_PATH . DS . 'Modal.php');

require_once(LIB_PATH . DS . 'MyPHPMailer.php');

require_once(LIB_PATH . DS . 'Nav.php');
require_once(LIB_PATH . DS . 'Upload.php');

// load database-related classes
require_once(LIB_PATH . DS . 'SetUp.php');

require_once(LIB_PATH . DS . 'user.php');
require_once(LIB_PATH . DS . 'UserApiToken.php');
require_once(LIB_PATH . DS . 'UserType.php');
require_once(LIB_PATH . DS . 'FailedLogin.php');
require_once(LIB_PATH . DS . 'BlacklistIp.php');
require_once(LIB_PATH . DS . "BrowserDetect.php");

require_once(LIB_PATH . DS . 'Project.php');

require_once(LIB_PATH . DS . 'Category1.php');
require_once(LIB_PATH . DS . 'Category2.php');
require_once(LIB_PATH . DS . 'Category.php');

require_once(LIB_PATH . DS . 'Client.php');
require_once(LIB_PATH . DS . 'Calendar.php');
require_once(LIB_PATH . DS . 'CalendarSeries.php');
require_once(LIB_PATH . DS . 'CalendarReminderRules.php');
require_once(LIB_PATH . DS . 'CalendarEmail.php');
require_once(LIB_PATH . DS . 'SavedLink.php');

require_once(LIB_PATH . DS . 'InvoiceActual.php');
require_once(LIB_PATH . DS . 'InvoiceSend.php');
require_once(LIB_PATH . DS . 'InvoiceEstimate.php');
require_once(LIB_PATH . DS . 'Links.php');
require_once(LIB_PATH . DS . 'LinksCategory.php');
require_once(LIB_PATH . DS . 'LinksPinnedColumn.php');
require_once(LIB_PATH . DS . 'LinksCategoryVisibility.php');
require_once(LIB_PATH . DS . 'LinksQuickLink.php');
require_once(LIB_PATH . DS . 'HeurePresence.php');

require_once(LIB_PATH . DS . 'MyCigarette.php');
require_once(LIB_PATH . DS . 'MyCigaretteByPeriod.php');
require_once(LIB_PATH . DS . 'Currency.php');
require_once(LIB_PATH . DS . 'MyExpensePerson.php');
require_once(LIB_PATH . DS . 'ToDoList.php');
require_once(LIB_PATH . DS . 'Note.php');

require_once(LIB_PATH . DS . 'MyExpenseType.php');
require_once(LIB_PATH . DS . 'MyHouseExpenseType.php');
require_once(LIB_PATH . DS . 'MyExpense.php');
require_once(LIB_PATH . DS . 'MyLoan.php');
require_once(LIB_PATH . DS . 'ExpenseDocumentVault.php');
require_once(LIB_PATH . DS . 'MyHouseExpense.php');
require_once(LIB_PATH . DS . 'Chat.php');
require_once(LIB_PATH . DS . 'ChatFriend.php');
require_once(LIB_PATH . DS . 'ChatFriendDjamila.php');


require_once(LIB_PATH . DS . 'Notification.php');
require_once(LIB_PATH . DS . 'Article.php');
require_once(LIB_PATH . DS . 'ArticleSubject.php');
require_once(LIB_PATH . DS . 'Book.php');
require_once(LIB_PATH . DS . 'BookCategory.php');

require_once(LIB_PATH . DS . 'Photo.php');
require_once(LIB_PATH . DS . 'Comment.php');

?>
