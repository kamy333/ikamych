<?php



/**
 * Created by PhpStorm.
 * User: Kamran
 * Date: 24.11.2015
 * Time: 00:47
 */
//protected static $db_fields = array('','','','','','','','','','');

class MyExpensePerson extends DatabaseObject {
    protected static $table_name="myexpense_person";

    protected static $db_fields = ['id', 'person_name', 'close_person', 'authorized_user', 'authorized_user_form', 'allow_edit_delete', 'default_currency', 'language', 'rank', 'comment'];

    protected static $required_fields =  ['person_name','rank'];

    protected static $db_fields_table_display_short = ['id', 'person_name', 'close_person', 'authorized_user', 'authorized_user_form', 'allow_edit_delete', 'default_currency', 'rank', 'language', 'comment'];

    protected static $db_fields_table_display_full = ['id', 'person_name', 'close_person', 'authorized_user', 'authorized_user_form', 'allow_edit_delete', 'default_currency', 'language', 'rank', 'comment'];
    protected static $db_field_exclude_table_display_sort = null;

    public static $fields_numeric=['id','rank'];

    public static $get_form_element = ['person_name', 'close_person', 'authorized_user', 'authorized_user_form', 'allow_edit_delete', 'default_currency', 'language', 'rank', 'comment'];
    public static $get_form_element_others = [];

    public static $form_default_value=[
        "person_name"=>"Pablo",
        "default_currency" => "CHF",
    ];

    protected static $form_properties= [

        "person_name" => ["type" => "text",
            "name" => 'person_name',
            "label_text" => "Person name",
            "placeholder" => "Person name",
            "required" => true,
        ],


        "close_person" => ["type" => "radio",
            [0,
                [
                    "label_all" => "Close person",
                    "name" => "close_person",
                    "label_radio" => "No",
                    "value" => "0",
                    "id" => "close_person_no",
                    "default" => true]],
            [1,
                [
                    "label_all" => "close_person",
                    "name" => "close_person",
                    "label_radio" => "Yes",
                    "value" => "1",
                    "id" => "close_person_yes",
                    "default" => false]],
        ],

        "authorized_user" => ["type" => "text",
            "name" => 'authorized_user',
            "label_text" => "Authorized User",
            "placeholder" => "Usernames for viewing, separated by commas",
            "required" => false,
        ],

        "authorized_user_form" => ["type" => "text",
            "name" => 'authorized_user_form',
            "label_text" => "Authorized User Form",
            "placeholder" => "Usernames for loans and repayments, separated by commas",
            "required" => false,
        ],

        "allow_edit_delete" => ["type" => "radio",
            [0, [
                "label_all" => "Allow Edit Delete (own entries only)",
                "name" => "allow_edit_delete", "label_radio" => "No",
                "value" => "0", "id" => "allow_edit_delete_no", "default" => true,
            ]],
            [1, [
                "name" => "allow_edit_delete", "label_radio" => "Yes",
                "value" => "1", "id" => "allow_edit_delete_yes", "default" => false,
            ]],
        ],

        "language" => ["type" => "text",
            "name" => 'language',
            "label_text" => "Language",
            "placeholder" => "language comma-separated if more than 1 en,fr,ptg",
            "required" => false,
        ],

        "comment" => ["type" => "textarea",
            "name" => 'comment',
            "label_text" => "Comment",
            "placeholder" => "input Comment",
            "required" => false,
        ],
        "rank" => ["type" => "number",
            "name" => 'rank',
            "label_text" => "Rank",
            'min' => 0,
            "placeholder"=>"a number to sort",
            "required" =>false,
        ],
    ];

    protected static $form_properties_search=[
        "search_all"=> ["type"=>"text",
            "name"=>'search_all',
            "label_text"=>"",
            "placeholder"=>"Search all",
            "required" =>false,
        ],

        "person_name"=> ["type"=>"select",
            "name"=>'search_person_name',
            "id"=>"search_person_name",
            "class"=>"MyExpensePerson",
            "label_text"=>"",
            "select_option_text"=>'Person Name',
            'field_option_0'=>"person_name",
            'field_option_1'=>"person_name",
            "required" =>false,
        ],
        "rank"=> ["type"=>"select",
            "name"=>'rank',
            "id"=>"search_rank",
            "class"=>"MyExpensePerson",
            "label_text"=>"",
            "select_option_text"=>'rank',
            'field_option_0'=>"rank",
            'field_option_1'=>"rank",
            "required" =>false,
        ],
        "download_csv" =>["type"=>"radio",
            [0,
                [
                    "label_all"=>"Dnld csv",
                    "name"=>"download_csv",
                    "label_radio"=>"non",
                    "value"=>"No",
                    "id"=>"visible_no",
                    "default"=>true]],
            [1,
                [
                    "label_all"=>"Dnld csv",
                    "name"=>"download_csv",
                    "label_radio"=>"oui",
                    "value"=>"Yes",
                    "id"=>"visible_yes",
                    "default" => true]],
        ],

    ];


    public static $db_field_search = ['search_all', 'person_name', 'download_csv'];


    public static $page_name = "Expense Person";

//    public static $page_manage="manage_MyExpensePerson.php";
//    public static $page_new="new_MyExpensePerson.php";
//    public static $page_edit="edit_MyExpensePerson.php";
//    public static $page_delete="delete_MyExpensePerson.php";

    public static $page_manage = "/public/admin/crud/ajax/manage_ajax.php?class_name=MyExpensePerson"; // "new_link.php";
    public static $page_new = "/public/admin/crud/ajax/new_ajax.php?class_name=MyExpensePerson"; // "new_link.php";
    public static $page_edit = "/public/admin/crud/ajax/edit_ajax.php?class_name=MyExpensePerson"; //  "edit_link.php";
    public static $page_delete = "/public/admin/crud/ajax/delete_ajax.php?class_name=MyExpensePerson"; //  "delete_link.php";
    public static $position_table = "positionRight"; // positionLeft // positionBoth  positionRight


    public static $form_class_dependency = ['MyExpense', 'MyExpenseType'];


    public static $per_page;


    public $id;
    public $person_name;
    public $close_person;
    public $authorized_user;
    public $authorized_user_form = '';
    public $allow_edit_delete = 0;
    public $default_currency = 'CHF';
    public $comment;
    public $rank;

    public $language;

    protected function table_cell_value($fieldname)
    {
        if ($fieldname === 'allow_edit_delete') {
            return ikamy_te((int) $this->allow_edit_delete === 1 ? 'Yes' : 'No');
        }
        return h((string) $this->$fieldname);
    }

    public static function get_form($name, $value = '', $type_form = '')
    {
        if ($name !== 'default_currency' || $type_form) {
            return parent::get_form($name, $value, $type_form);
        }
        // This setting stores the currency code. The generic select expects numeric IDs.
        $current = $_POST[$name] ?? $value;
        $html = '<div class="form-group"><label class="col-sm-3 control-label" for="default_currency">'
            . ikamy_tr('Default Currency', 'Devise par défaut')
            . '</label><div class="col-sm-9"><select class="form-control" id="default_currency" name="default_currency" required>';
        foreach (Currency::find_by_sql('SELECT currency FROM currency ORDER BY `rank`, currency') as $currency) {
            $selected = $current === $currency->currency ? ' selected' : '';
            $code = h($currency->currency);
            $html .= '<option value="' . $code . '"' . $selected . '>' . $code . '</option>';
        }
        return $html . '</select></div></div>';
    }

    public static function get_form_properties($name)
    {
        $properties = parent::get_form_properties($name);
        if ($name === 'allow_edit_delete' || $name === 'close_person') {
            foreach ([0, 1] as $i) {
                $properties[$i][1]['label_radio'] = ikamy_t($properties[$i][1]['label_radio']);
            }
        }
        return $properties;
    }

    public function form_validation()
    {
        $valid = new FormValidation();

        $valid->validate_presences(self::$required_fields);
        $this->default_currency = strtoupper(trim($this->default_currency));
        if (!preg_match('/^[A-Z]{3}$/D', $this->default_currency) || !Currency::find_by_name($this->default_currency)) {
            $valid->errors['default_currency'] = ikamy_tr('Choose an available currency.', 'Choisis une devise disponible.');
        }
        if (!in_array((string) $this->allow_edit_delete, ['0', '1'], true)) {
            $valid->errors['allow_edit_delete'] = ikamy_tr('Choose Yes or No.', 'Choisis Oui ou Non.');
        }
        $names = array_unique(array_filter(array_map('trim', explode(',', $this->authorized_user_form)), 'strlen'));
        $this->authorized_user_form = implode(', ', $names);
        if (mb_strlen($this->authorized_user_form) > 200) {
            $valid->errors['authorized_user_form'] = ikamy_tr('Use at most 200 characters.', 'Maximum 200 caractères.');
        } else {
            foreach ($names as $name) {
                $user = User::find_by_username($name);
                if (!$user || $user->username !== $name) {
                    $valid->errors['authorized_user_form'] = ikamy_tr(
                        'Check the exact usernames for form access.',
                        'Vérifie les identifiants exacts pour la saisie.'
                    );
                    break;
                }
            }
        }
        return $valid;



    }
    
    public static function find_by_name($name="") {
        $result_array = self::find_by_sql_prepared(
            "SELECT * FROM " . self::$table_name . " WHERE person_name = ? LIMIT 1",
            [$name],
            "s"
        );
        return !empty($result_array) ? array_shift($result_array) : false;
    }

    public static function  table_nav_additional(){
        $output="</a><span>&nbsp;</span>";
        $output.="<a  class=\"btn btn-primary\"  href=\"". MyExpense::$page_new ."\">Add New Expense ". " </a><span>&nbsp;</span>";
        $output.="<a  class=\"btn btn-primary\"  href=\"". MyExpenseType::$page_new ."\">Add New Type ". " </a></a><span>&nbsp;</span>";
        $output.="<a  class=\"btn btn-primary\"  href=\"". MyExpense::$page_manage ."\">View Expense ". " </a><span>&nbsp;</span>";
        $output.="<a  class=\"btn btn-primary\"  href=\"". MyExpenseType::$page_manage ."\">View Type ". " </a>";
        return $output;
    }

}
