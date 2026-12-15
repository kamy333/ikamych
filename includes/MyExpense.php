<?php



/**
 * Created by PhpStorm.
 * User: Kamran
 * Date: 24.11.2015
 * Time: 00:47
 */

//protected static $db_fields = array('','','','','','','','','','');

class MyExpense extends DatabaseObject
{
    protected static $table_name = "myexpense";
    protected static $table_name2 = "myexpense_person";
    protected static $table_name3 = "myexpense_type";

// 'currency_id','Account','debitor','creditor'

    protected static $db_fields = ['id', 'amount', 'cash', 'ccy_id', 'rate', 'person_id', 'expense_type_id', 'expense_date', 'comment', 'document', 'modification_time'];

    protected static $required_fields = ['amount', 'cash', 'ccy_id', 'person_id', 'expense_type_id', 'expense_date'];

    protected static $db_fields_table_display_short = ['id', 'amount', 'cash', 'is_cash', 'amountCHF', 'ccy_id', 'currency', 'rate', 'person_id', 'person_name', 'expense_type_id', 'expense_type', 'expense_date', 'category', 'document_lnk'];

    protected static $db_fields_table_display_full = ['id', 'amount', 'cash', 'is_cash', 'amountCHF', 'currency', 'rate', 'person_id', 'person_name', 'expense_type_id', 'expense_type', 'expense_date', 'category', 'document', 'document_lnk', 'comment', 'modification_time'];

    protected static $db_field_exclude_table_display_sort = ['amountCHF', 'document_lnk'];

    protected static $db_field_include_table_display_sort = [
        'person_name' => 'person_id', 'expense_type' => 'expense_type_id', 'currency' => 'ccy_id', 'is_cash' => 'cash'];

    public static $fields_numeric = ['id', 'amount', 'amountCHF', 'person_id', 'expense_type_id', 'ccy_id', 'rate', 'cash'];
    public static $fields_numeric_format = ['amount', 'amountCHF'];

    public static $get_form_element = ['amount', 'cash', 'ccy_id', 'rate', 'expense_date', 'person_id', 'expense_type_id', 'comment', 'document', 'modification_time'];

    public static $get_form_element_others = [];

    public static $form_default_value = [
        "expense_date" => "now()",
        "modification_time" => "nowtime()",
        "amount" => "0",
        "ccy_id" => "1",
//        "currency"=>"CHF",
        "rate" => "1"

    ];


    protected static $form_properties = [

        "amount" => ["type" => "number",
            "name" => 'amount',
            "label_text" => "Amount",
//            'min' => 0,
            "placeholder" => "Amount",
            "step" => "0.01",
            "required" => true,
            "disallow_zero" => true,
        ],
        "cash" => ["type" => "radio",
            [0,
                [
                    "label_all" => "is Cash",
                    "name" => "cash",
                    "label_radio" => "No",
                    "value" => "0",
                    "id" => "cash_no",
                    "default" => true]],
            [1,
                [
                    "label_all" => "is Cash",
                    "name" => "cash",
                    "label_radio" => "Yes",
                    "value" => "1",
                    "id" => "cash_yes",
                    "default" => false]],
        ],
        "ccy_id" => ["type" => "select",
            "name" => 'ccy_id',
            "class" => "Currency",
            "label_text" => "Currency",
            "select_option_text" => 'Currency',
            'field_option_0' => "id",
            'field_option_1' => "currency",
            "required" => true,
        ],
        "rate" => ["type" => "number",
            "name" => 'rate',
            "id" => "rate",
            "label_text" => "Rate",
            'min' => 0.00001,
            "placeholder" => "Rate to CHF",
            "required" => true,
            "step" => "0.00001"
        ],
        "person_id" => ["type" => "select",
            "name" => 'person_id',
            "class" => "MyExpensePerson",
            "label_text" => "Person Name ID",
            "select_option_text" => 'Person Name',
            'field_option_0' => "id",
            'field_option_1' => "person_name",
            "required" => true,
        ],
//        "person_name"=> array("type"=>"select",
//            "name"=>'person_name',
//            "class"=>"MyExpensePerson",
//            "label_text"=>"Person Name",
//            "select_option_text"=>'Person Name',
//            'field_option_0'=>"person_name",
//            'field_option_1'=>"person_name",
//            "required" =>true,
//        ),
        "expense_type_id" => ["type" => "select",
            "name" => 'expense_type_id',
            "class" => "MyExpenseType",
            "label_text" => "Expense Type",
            "select_option_text" => 'Expense Type',
            'field_option_0' => "id",
            'field_option_1' => "expense_type",
            "required" => true,
        ],
//        "expense_type"=> array("type"=>"select",
//            "name"=>'expense_type',
//            "class"=>"MyExpenseType",
//            "label_text"=>"Expense Type",
//            "select_option_text"=>'Expense Type',
//            'field_option_0'=>"expense_type",
//            'field_option_1'=>"expense_type",
//            "required" =>true,
//        ),
        "expense_date" => ["type" => "date",
            "name" => 'expense_date',
            "label_text" => "Expense Date",
            "placeholder" => "Input Date",
            "required" => true,
        ],
        "comment" => ["type" => "textarea",
            "name" => 'comment',
            "label_text" => "Comment",
            "placeholder" => "input Comment",
            "required" => false,
        ],
        "document" => ["type" => "text",
            "name" => 'document',
            "label_text" => "document",
            "placeholder" => "documents comma-separated if more than 1",
            "required" => false,
        ],
        "modification_time" => ["type" => "datetime",
            "name" => 'modification_time',
            "label_text" => "modification_time",
            "placeholder" => "modification_time",
            "required" => true,
        ],
    ];

    protected static $form_properties_search = [
        "search_all" => ["type" => "text",
            "name" => 'search_all',
            "label_text" => "",
            "placeholder" => "Search all",
            "required" => false,
        ],
        "person_id" => ["type" => "select",
            "name" => 'person_id',
            "id" => "search_person_id",
            "class" => "MyExpensePerson",
            "label_text" => "",
            "select_option_text" => 'Person Name',
            'field_option_0' => "id",
            'field_option_1' => "person_name",
            "required" => false,
        ],
        "amount" => ["type" => "select",
            "name" => 'amount',
            "id" => "search_amount",
            "class" => "MyExpense",
            "label_text" => "",
            "select_option_text" => 'Amount',
            'field_option_0' => "amount",
            'field_option_1' => "amount",
            "required" => false,
        ],
        "cash" => ["type" => "select",
            "name" => 'cash',
            "id" => "search_cash",
            "class" => "MyExpense",
            "label_text" => "",
            "select_option_text" => 'Cash',
            'field_option_0' => "cash",
            'field_option_1' => "cash",
            "required" => false,
        ],
        "ccy_id" => ["type" => "select",
            "name" => 'ccy_id',
            "id" => "search_ccy_id",
            "class" => "Currency",
            "label_text" => "Currency",
            "select_option_text" => 'Currency',
            'field_option_0' => "id",
            'field_option_1' => "currency",
            "required" => false,
        ],

        "rate" => ["type" => "number",
            "name" => 'rate',
            "id" => "rate",
            "label_text" => "Rate",
            'min' => 0,
            "placeholder" => "Rate to CHF",
            "required" => false,
        ],

        "expense_type_id" => ["type" => "select",
            "name" => 'expense_type_id',
            "id" => "search_expense_type",
            "class" => "MyExpenseType",
            "label_text" => "",
            "select_option_text" => 'Expense type',
            'field_option_0' => "id",
            'field_option_1' => "expense_type",
            "required" => false,
        ],
        "expense_date" => ["type" => "select",
            "name" => 'expense_date',
            "id" => "search_expense_date",
            "class" => "MyExpense",
            "label_text" => "",
            "select_option_text" => 'Expense type',
            'field_option_0' => "expense_date",
            'field_option_1' => "expense_date",
            "required" => false,
        ],

        "download_csv" => ["type" => "radio",
            [0,
                [
                    "label_all" => "Dnld csv",
                    "name" => "download_csv",
                    "label_radio" => "non",
                    "value" => "No",
                    "id" => "visible_no",
                    "default" => true]],
            [1,
                [
                    "label_all" => "Dnld csv",
                    "name" => "download_csv",
                    "label_radio" => "oui",
                    "value" => "Yes",
                    "id" => "visible_yes",
                    "default" => true]],
        ],

    ];


    public static $db_field_search = ['search_all', 'amount', 'ccy_id', 'person_id', 'expense_type_id', 'expense_date', 'comment', 'download_csv'];


    public static $page_name = "Expense Loan";

//    public static $page_manage = "/public/admin/crud/ajax/manage_ajax.php?class_name=MyExpense"; // "new_link.php";
    public static $page_manage = "/public/admin/crud/data/manage_data.php?class_name=MyExpense"; // "new_link.php";
    public static $page_new = "/public/admin/crud/ajax/new_ajax.php?class_name=MyExpense"; // "new_link.php";

//    public static $page_edit = "/public/admin/crud/ajax/edit_ajax.php?class_name=MyExpense"; //  "edit_link.php";
    public static $page_edit = "/public/admin/crud/data/edit_data.php?class_name=MyExpense"; //  "edit_link.php"

    public static $page_delete = "/public/admin/crud/ajax/delete_ajax.php?class_name=MyExpense"; //  "delete_link.php";
    public static $position_table = "positionBoth"; // positionLeft // positionBoth  positionRight

    public static $form_class_dependency = ['MyExpensePerson', 'MyExpenseType'];

    public static $per_page;

    public $id;
    public $amount;
    public $cash;
    public $is_cash;
    public $amountCHF;
    public $person_id;
    public $person_name;
    public $expense_type;
    public $expense_type_id;
    public $expense_date;
    public $comment;
    public $modification_time;
    public $currency;
    public $ccy_id;
    public $rate;
    public $rate_source;
    public $rate_date;
    public $document;
    public $document_lnk;

    public $category;

    public $itemsCount;
    public $total;
    public $side;
    public $rate_side;
    public $Yr;
    public $Mth;
    public $MthName;
    public $Amt_Pret;
    public $Amt_PretCHF;
    public $Amt_Rbt;
    public $Amt_RbtCHF;

    protected static function manage_order_columns(): array
    {
        $columns = parent::manage_order_columns();
        if (static::class !== self::class) {
            return $columns;
        }

        $expenseType = 'FROM myexpense_type WHERE myexpense_type.id = myexpense.expense_type_id';
        $displayAmount = "CASE SIGN((SELECT side {$expenseType}))
            WHEN -1 THEN -ABS(amount) WHEN 1 THEN ABS(amount) ELSE amount END";
        $columns['amount'] = $displayAmount;
        return $columns + [
            'amountCHF' => "CASE (SELECT rate_side FROM currency WHERE currency.id = myexpense.ccy_id)
                WHEN 'Multiply' THEN ({$displayAmount}) * rate
                ELSE ({$displayAmount}) / NULLIF(rate, 0) END",
            'person_name' => '(SELECT person_name FROM myexpense_person WHERE myexpense_person.id = myexpense.person_id)',
            'currency' => '(SELECT currency FROM currency WHERE currency.id = myexpense.ccy_id)',
            'expense_type' => "(SELECT expense_type {$expenseType})",
            'category' => "(SELECT category {$expenseType})",
        ];
    }


//    public function save()
//    {
//        isset($this->id) ? $this->send_email("updated") : $this->send_email("added/created");
//        return parent::save(); // TODO: Change the autogenerated stub
//    }

    public function delete()
    {
//        $this->send_email("deleted");
        return parent::delete(); // TODO: Change the autogenerated stub
    }

    public function tr($td1, $td2)
    {
        $output = "";
        $output .= "<tr>";
        $output .= "<td>$td1</td>";
        $output .= "<td>$td2</td>";
        $output .= "</tr>";

        return $output;

    }

    public function table_in_language($language)
    {
        global $logo;
        $message = "";

        if ($language == "english" || $language == "en") {
            $date = date_create($this->expense_date);
            $mydate = date_format($date, "d-M-Y");

            $message .= "<hr>";
            $message .= "<table>";

            $message .= $this->tr("Name", "{$this->person_name}");
            $message .= $this->tr("Type", "{$this->expense_type}");
            $message .= $this->tr("Date", "{$mydate}");
            $message .= $this->tr("Currency", "{$this->currency}");
            $message .= $this->tr("Amount CCY", format_number($this->amount));
            $message .= $this->tr("Rate CCY", "{$this->rate}");
            $message .= $this->tr("Amount CHF", format_number($this->amountCHF));
            $message .= $this->tr("Comment:", h($this->comment));

            $message .= "</table>";
            $message .= "<hr>";

            $message .= "<br>Many thanks<br>";

        } elseif ($language == "french" || $language == "fr") {
            $date = date_create($this->expense_date);
            $mydate = date_format($date, "d-M-Y");

            $message .= "<hr>";
            $message .= "<table>";

            $message .= $this->tr("Nom", "{$this->person_name}");
            $message .= $this->tr("Type", "{$this->expense_type}");
            $message .= $this->tr("Date", "{$mydate}");
            $message .= $this->tr("Ccy", "{$this->currency}");
            $message .= $this->tr("Montant", format_number($this->amount));
            $message .= $this->tr("taux fx", "{$this->rate}");
            $message .= $this->tr("Montant CHF", format_number($this->amountCHF));
            $message .= $this->tr("commentaire:", h($this->comment));

            $message .= "</table>";
            $message .= "<hr>";

            $message .= "<br>Meilleures salutations<br>";

        } elseif ($language == "portuguese" || $language == "ptg") {
            $date = date_create($this->expense_date);
            $mydate = date_format($date, "d-M-Y");

            $message .= "<hr>";
            $message .= "<table>";

            $message .= $this->tr("Nome", "{$this->person_name}");
            $message .= $this->tr("Tipo", "{$this->expense_type}");
            $message .= $this->tr("Encontro", "{$mydate}");
            $message .= $this->tr("Moeda", "{$this->currency}");
            $message .= $this->tr("Montante em moeda", format_number($this->amount));
            $message .= $this->tr(ud8("taxa de câmbio"), "{$this->rate}");
            $message .= $this->tr(ud8("Montante em Franco suíço"), format_number($this->amountCHF));
            $message .= $this->tr(ud8("comentário:"), h($this->comment));

            $message .= "</table>";
            $message .= "<hr>";

            $message .= "<br>Cumprimentos<br>";
        }

        $message .= "{$logo}<br>";


        return $message;
    }

    public function send_email($type)
    {
        global $logo;
        $mail = new MyPHPMailer();

        $kamy = User::find_by_username("kamy");

        $message = $logo . "<br><br>";

        $myperson = MyExpensePerson::find_by_id($this->person_id);

        if (!$myperson->authorized_user) {
            return "";
        } else {
            return "";
        }

        $auth_users = explode(",", $myperson->authorized_user);
        $msg_user = "";

        foreach ($auth_users as $auth_user) {
            $user = User::find_by_username($auth_user);
            if (1 == 2) {
                if ($user) {
                    $mail->addAddress($user->email, $user->nom);
                    $msg_user .= $user->first_name . ",";
                }
            }
        }

        $mail->addAddress($kamy->email, $kamy->nom);
//        $mail->addBCC("kamy@ikamy.ch");
        $mail->Subject = "ikamy.ch ";

        if ($type == "updated") {
            $type_en = "updated";
            $type_fr = mb_convert_encoding("Actualisation", 'ISO-8859-1');
            $type_ptg = mb_convert_encoding("atualizada", 'ISO-8859-1');

        } elseif ($type == "added/created") {
            $type_en = "added/created";
            $type_fr = mb_convert_encoding("Ajout / creation", 'ISO-8859-1');
            $type_ptg = mb_convert_encoding("adicionado / criado", 'ISO-8859-1');
        } elseif ($type == "deleted") {
            $type_en = "deleted";
            $type_fr = mb_convert_encoding("Suppressipn", 'ISO-8859-1');
            $type_ptg = mb_convert_encoding("apagada", 'ISO-8859-1');
        }

        $languages = explode(",", $myperson->language);

        foreach ($languages as $language) {
            if ($language == "english" || $language == "en") {
                $type = $type_en;
                $notice = utf8_decode("Notice");
                $message .= "<b>Dear  {$msg_user} {$kamy->first_name},</b><br><br>";
                $lnk = "<a href= '" . SITE_URL . "/Inspinia/loan_exp.php'>Click here to access loan page</a>";
                $message .= "<p>We have {$type} the loan expense for {$this->person_name}<br><br>";
                $message .= " {$lnk}";
                $message .= "&nbsp;&nbsp;&nbsp;<span style='font-size: smaller'><i>You may need to login with your credential before</i></span> <br></p>";

            } elseif ($language == "french" || $language == "fr") {
                $type = mb_convert_encoding($type_fr, 'ISO-8859-1');
                $notice = mb_convert_encoding("Notification", 'ISO-8859-1');
                $message .= "<b>Cher(e)  {$msg_user} {$kamy->first_name},</b><br><br>";
                $lnk = "<a href= '" . SITE_URL . "/Inspinia/loan_exp.php'>" .
                    mb_convert_encoding("Cliquer ici pour accèder page emprunt", 'ISO-8859-1')
                    . "</a>";

                $message .= "<p>" .
                    mb_convert_encoding(" {$type} de la table d'emprunt pour {$this->person_name}", 'ISO-8859-1')
                    . "<br><br>";
                $message .= " {$lnk}";
                $message .= "&nbsp;&nbsp;&nbsp;<span style='font-size: smaller'><i>" .
                    mb_convert_encoding("Il se peut que vous devez logger sur le site avant d'accèder à la page", 'ISO-8859-1')
                    . "</i></span> <br></p>";

            } elseif ($language == "portuguese" || $language == "ptg") {
                $type = $type_ptg;
                $notice = mb_convert_encoding("Notificação", 'ISO-8859-1');
                $message .= "<b>" .
                    mb_convert_encoding("Querida, Querido  {$msg_user} {$kamy->first_name},", 'ISO-8859-1')
                    . "</b><br><br>";
                $lnk = "<a href= '" . SITE_URL . "/Inspinia/loan_exp.php?person_id=$this->person_id'>" .
                    mb_convert_encoding("Clique aqui empréstimo para revisar", 'ISO-8859-1')
                    . "</a>";

                $message .= "<p>" .
                    mb_convert_encoding("Nós temos {$type} a despesa de empréstimo para {$this->person_name}", 'ISO-8859-1')
                    . "<br><br>";
                $message .= " {$lnk}";
                $message .= "&nbsp;&nbsp;&nbsp;<span style='font-size: smaller'><i>" .
                    mb_convert_encoding("Você pode precisar fazer o login com sua credencial antes", 'ISO-8859-1')
                    . "</i></span> <br></p>";
            }

            $message .= $this->table_in_language($language);

            $message .= "<br><br><hr>";

            $mail->Subject .= "- {$notice}: {$this->person_name} - {$type}";

        }


        //Send HTML or Plain Text email
        $mail->isHTML(true);
        $mail->Body = $message;
        //   $mail->AltBody = "This is the plain text version of the email content";

        if (!$mail->send()) {
            echo "Mailer Error: " . $mail->ErrorInfo;
        }

        return "";

    }

    public static function by_person()
    {
        $output = "";
        array_push(static::$db_fields, 'total', 'itemsCount', 'amountCHF');
        $table = static::$table_name;
        $sql = "SELECT 
    person_id,
    COUNT(id) AS itemsCount,
    SUM(amount) AS amount,
    SUM(amount * rate) AS amountCHF 
    
FROM
    $table

GROUP BY person_id;";


        $table_class = Table::full_table_class();

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Name" . "</th>
                          <th class='text-center'>No Items" . "</th>
                          <th class='text-center'>Total CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);
        if ($results) {

            foreach ($results as $result) {

                $myperson = MyExpensePerson::find_by_id($result->person_id);
                $person = $myperson->person_name;

                $output .= "<tr>";
                $output .= "<td class='text-center'>{$person}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
                $output .= "<td class='text-right'>" . number_format($result->amountCHF, 2) . "</td>";
                $output .= "</tr>";

                unset($ccy);
                unset($person);
            }
        }

        unset($results);

        $sum = number_format(static::sum_field_where($field = "amount * rate"), 2);

        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 1);
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "</tr>";

        $output .= "</table>";
        return $output;
    }

    public static function by_person_pret_Rbt()
    {
        $output = "";
        array_push(static::$db_fields, 'total', 'itemsCount', 'amountCHF');
        $table = static::$table_name;
        $sql = "SELECT 
    person_id,
    COUNT(id) AS itemsCount,
    SUM(amount) AS amount,
    SUM(amount * rate) AS amountCHF 
    
FROM
    $table
    
 WHERE  (expense_type_id=1 or expense_type_id=3) and person_id !=6   
GROUP BY person_id;";


        $table_class = Table::full_table_class();

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Name" . "</th>
                          <th class='text-center'>No Items" . "</th>
                          <th class='text-center'>Total CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);
        if ($results) {

            foreach ($results as $result) {

                $myperson = MyExpensePerson::find_by_id($result->person_id);
                $person = $myperson->person_name;

                $output .= "<tr>";
                $output .= "<td class='text-center'>{$person}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
                $output .= "<td class='text-right'>" . number_format($result->amountCHF, 2) . "</td>";
                $output .= "</tr>";

                unset($ccy);
                unset($person);
            }
        }

        unset($results);

        $sum = number_format(static::sum_field_where($field = "amount * rate"), 2);

        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 1);
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "</tr>";

        $output .= "</table>";
        return $output;
    }

    public static function by_person_receivable()
    {
        $output = "";
        array_push(static::$db_fields, 'total', 'itemsCount', 'amountCHF');
        $table = static::$table_name;
        $sql = "SELECT 
    person_id,
    COUNT($table.id) AS itemsCount,
    SUM($table.amount) AS amount,
    SUM($table.amount * $table.rate) AS amountCHF
FROM
    $table
    LEFT JOIN myexpense_type
ON $table.expense_type_id = myexpense_type.id 
 WHERE   myexpense_type.expense_type=\"Pret\" or myexpense_type.expense_type=\"Rbt\" 
GROUP BY $table.person_id;";


        $table_class = Table::full_table_class();

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Name" . "</th>
                          <th class='text-center'>No Items" . "</th>
                          <th class='text-center'>Total CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);
        if ($results) {

            foreach ($results as $result) {

                $myperson = MyExpensePerson::find_by_id($result->person_id);
                $person = $myperson->person_name;

                $output .= "<tr>";
                $output .= "<td class='text-center'>{$person}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
                $output .= "<td class='text-right'>" . number_format($result->amountCHF, 2) . "</td>";
                $output .= "</tr>";

                unset($ccy);
                unset($person);
            }
        }

        unset($results);

        $where = " WHERE expense_type_id=1 OR expense_type_id=3 ";
        $sum = number_format(static::sum_field_where($field = "amount * rate", $where), 2);

        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 1);
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "</tr>";

        $output .= "</table>";
        return $output;
    }

    public static function by_person_don()
    {
        $output = "";
        array_push(static::$db_fields, 'total', 'itemsCount', 'amountCHF');
        $table = static::$table_name;
        $sql = "SELECT 
    person_id,
    COUNT($table.id) AS itemsCount,
    SUM($table.amount) AS amount,
    SUM($table.amount * $table.rate) AS amountCHF
FROM
    $table
    LEFT JOIN myexpense_type
ON $table.expense_type_id = myexpense_type.id 
 WHERE   myexpense_type.expense_type=\"Give\" or myexpense_type.expense_type=\"Received\" 
GROUP BY $table.person_id;";


        $table_class = Table::full_table_class();

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Name" . "</th>
                          <th class='text-center'>No Items" . "</th>
                          <th class='text-center'>Total CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);
        if ($results) {

            foreach ($results as $result) {

                $myperson = MyExpensePerson::find_by_id($result->person_id);
                $person = $myperson->person_name;

                $output .= "<tr>";
                $output .= "<td class='text-center'>{$person}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
                $output .= "<td class='text-right'>" . number_format($result->amountCHF, 2) . "</td>";
                $output .= "</tr>";

                unset($ccy);
                unset($person);
            }
        }

        unset($results);

        $where = " WHERE expense_type_id=4 OR expense_type_id=5 ";
        $sum = number_format(static::sum_field_where($field = "amount * rate", $where), 2);

        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 1);
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "</tr>";

        $output .= "</table>";
        return $output;
    }

    public static function by_person_ccy()
    {
        $output = "";
        array_push(static::$db_fields, 'total', 'itemsCount', 'amountCHF');
        $table = static::$table_name;
        $sql = "SELECT 
    person_id, ccy_id,
    COUNT(id) AS itemsCount,
    SUM(amount) AS amount,
    SUM(amount * rate) AS amountCHF
FROM
    $table
GROUP BY person_id,ccy_id;";


        $table_class = Table::full_table_class();

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Name" . "</th>
                          <th class='text-center'>CCY" . "</th>     
                          <th class='text-center'>Items" . "</th>
                          <th class='text-center'>Total CCY" . "</th>
                          <th class='text-center'>Total CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);
        if ($results) {

            foreach ($results as $result) {

                $myCurrency = Currency::find_by_id($result->ccy_id);
                $ccy = $myCurrency->currency;

                $myperson = MyExpensePerson::find_by_id($result->person_id);
                $person = $myperson->person_name;

                $output .= "<tr>";
                $output .= "<td class='text-center'>{$person}</td>";
//                $output.="<td class='text-center'>{$result->person_name}</td>";
//                $output.="<td class='text-center'>{$result->person_id}</td>";
                $output .= "<td class='text-center'>{$ccy}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
                $output .= "<td class='text-right'>" . number_format($result->amount, 2) . "</td>";
                $output .= "<td class='text-right'>" . $result->expense_type_id . "</td>";

                $output .= "</tr>";

                unset($ccy);
                unset($person);
            }
        }

        unset($results);

        $sum = number_format(static::sum_field_where($field = "amount * rate"), 2);

        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 3);
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "</tr>";

        $output .= "</table>";
        return $output;
    }

    public static function by_ccy()
    {
        $output = "";
        array_push(static::$db_fields, 'total', 'itemsCount', 'amountCHF');
        $table = static::$table_name;
        $sql = "SELECT 
    ccy_id,
    COUNT(id) AS itemsCount,
    SUM(amount) AS amount,
    SUM(amount * rate) AS amountCHF
FROM
    $table
GROUP BY ccy_id;";


        $table_class = Table::full_table_class();

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                           <th class='text-center'>CCY" . "</th>     
                          <th class='text-center'>Items" . "</th>
                          <th class='text-center'>Total CCY" . "</th>
                          <th class='text-center'>Total CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);
        if ($results) {

            foreach ($results as $result) {

                $myCurrency = Currency::find_by_id($result->ccy_id);
                $ccy = $myCurrency->currency;

//                $myperson=MyExpensePerson::find_by_id($result->person_id);
//                $person=$myperson->person_name;

                $output .= "<tr>";
//                $output.="<td class='text-center'>{$person}</td>";
//                $output.="<td class='text-center'>{$result->person_name}</td>";
//                $output.="<td class='text-center'>{$result->person_id}</td>";
                $output .= "<td class='text-center'>{$ccy}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
                $output .= "<td class='text-right'>" . number_format($result->amount, 2) . "</td>";
                $output .= "<td class='text-right'>" . number_format($result->amountCHF, 2) . "</td>";
                $output .= "<td class='text-right'>" . $result->expense_type_id . "</td>";

                $output .= "</tr>";

                unset($ccy);
                unset($person);
            }
        }

        unset($results);

        $sum = number_format(static::sum_field_where($field = "amount * rate"), 2);

        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 2);
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "</tr>";

        $output .= "</table>";
        return $output;
    }

    public static function by_type()
    {
        $output = "";
        array_push(static::$db_fields, 'total', 'itemsCount', 'amountCHF');
        $table = static::$table_name;
        $sql = "SELECT 
    expense_type_id,
    COUNT(id) AS itemsCount,
    SUM(amount) AS amount,
    SUM(amount * rate) AS amountCHF
FROM
    $table
GROUP BY expense_type_id;";

        $table_class = Table::full_table_class();
//        str_repeat("&nbsp;", 4)
        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Expense Type" . "</th>     
                          <th class='text-center'>Items" . "</th>
                          <th class='text-center'>Total Type" . "</th>
                          <th class='text-center'>Total CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);
        if ($results) {

            foreach ($results as $result) {


                $myType = MyExpenseType::find_by_id($result->expense_type_id);
                $type = $myType->expense_type;

//                $myperson=MyExpensePerson::find_by_id($result->person_id);
//                $person=$myperson->person_name;

                $output .= "<tr>";
//                $output.="<td class='text-center'>{$person}</td>";
//                $output.="<td class='text-center'>{$result->person_name}</td>";
//                $output.="<td class='text-center'>{$result->person_id}</td>";
                $output .= "<td class='text-center'>{$type}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
                $output .= "<td class='text-right'>" . number_format($result->amount, 2) . "</td>";
                $output .= "<td class='text-right'>" . number_format($result->amountCHF, 2) . "</td>";
                $output .= "</tr>";

                unset($type);
                unset($myType);
            }
        }

        unset($results);

        $sum = number_format(static::sum_field_where($field = "amount * rate"), 2);

        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 2);
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "</tr>";

        $output .= "</table>";
        return $output;
    }

    public function form_validation()
    {
        $valid = new FormValidation();

        $valid->validate_presences(self::$required_fields);
        $valid->is_numeric('amount');
        $valid->is_numeric('rate');
        if (!is_numeric($this->rate) || !is_finite((float) $this->rate)
            || (float) $this->rate < 0.00001 || (float) $this->rate > 99999.99999) {
            $valid->errors['rate'] = ikamy_tr('Enter a positive exchange rate.', 'Saisis un taux de change positif.');
        }
        if (!$valid->errors) {
            $this->set_up_display();
            if ($this->currency === 'CHF' && (float) $this->rate !== 1.0) {
                $valid->errors['rate'] = ikamy_tr('The CHF rate must be 1.', 'Le taux CHF doit être égal à 1.');
            }
        }
        $amount = trim((string)($_POST['amount'] ?? ''));
        if ($amount !== '' && is_numeric($amount) && (float)$amount == 0.0) {
            $valid->errors['amount_zero'] = "Amount cannot be zero";
        }
//        $valid->validate_min_lengths(array('currency'=>3));
//        $valid->validate_max_lengths(array('currency'=>3));
        return $valid;


    }

    public static function table_nav_additional()
    {
        $output = "</a><span>&nbsp;</span>";
        $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpensePerson::$page_new . "\">Add New Person " . " </a><span>&nbsp;</span>";
        $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpenseType::$page_new . "\">Add New Type " . " </a></a><span>&nbsp;</span>";
        $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpensePerson::$page_manage . "\">View Person " . " </a><span>&nbsp;</span>";
        $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpenseType::$page_manage . "\">View Type " . " </a>";

        $output .= "<a  class=\"btn btn-info\"  href=\"" . "/Inspinia/loan_exp.php" . "\">Mum " . " </a>";

        return $output;
    }

    public function insert_link_document($folder)
    {

//        $folder = "/public/img/maman_document/";
        $lnk = "";

        if ($this->document && User::is_admin()) {
            $file = trim($this->document);
//            $full_path = $folder . $file;
//            $full_path2 =$_SERVER["DOCUMENT_ROOT"]. $folder . $file;
            $documents = explode(",", $this->document);
            $documentSource = ExpenseDocumentVault::sourceForExpense($this);

            if ($documentSource === null) {
                return '';
            }

            $nbsp = str_repeat("&nbsp;", 1);

            foreach ($documents as $document) {
                $document = trim($document);
                if ($document === '') {
                    continue;
                }

                $pi = pathinfo($document);
                $txt = $pi['filename'];
                $ext = strtolower($pi['extension'] ?? '');
                $file = $document;
                $full_path = $folder . $file;
                $full_path2 = $_SERVER["DOCUMENT_ROOT"] . $folder . $file;

                if (file_exists($full_path2)) {
                    $safe_document = h($document);
                    $secureDocumentUrl = ExpenseDocumentVault::documentUrl($documentSource, $this->id, $document);

                    if ($secureDocumentUrl === '') {
                        continue;
                    }

                    if ($ext == "pdf") {
                        $safe_document_url = h($secureDocumentUrl);
                        $lnk .= "<a href='{$safe_document_url}' target='_blank' rel='noopener noreferrer'><button type='button' class='btn btn-danger' data-toggle='tooltip' data-placement='left' title='{$safe_document}'><i class='fa fa-file-pdf-o'></i></button></a>";


                    } elseif ($ext == "jpg" || $ext == "jpeg" || $ext == "png") {
                        $safe_document_url = h($secureDocumentUrl);
                        $lnk .= "<a href='{$safe_document_url}' target='_blank' rel='noopener noreferrer'><button type='button' class='btn btn-info' data-toggle='tooltip' data-placement='left' title='{$safe_document}'><i class='fa fa-file-photo-o'></i></button></a>";

                    }

                }

            }

        } else {
            $lnk .= "";
        }

        return trim($lnk);
    }


    protected function table_cell_value($fieldname)
    {
        return $fieldname === 'comment' ? h($this->comment) : parent::table_cell_value($fieldname);
    }

    public function create()
    {
        if (static::$table_name === 'myexpense') {
            $currency = Currency::find_by_id($this->ccy_id);
            if (!$currency || !is_numeric($this->rate) || !is_finite((float) $this->rate)
                || $this->rate < 0.00001 || $this->rate > 99999.99999
                || ($currency->currency === 'CHF' && (float) $this->rate !== 1.0)) {
                return false;
            }
        }
        return parent::create();
    }

    // An explicit override in the standard admin editor must cancel automatic repricing.
    protected function sanitized_attributes()
    {
        global $database;
        $attributes = parent::sanitized_attributes();
        if (static::$table_name === 'myexpense' && !empty($this->id)) {
            $old = $database->fetch_array($database->query_prepared(
                'SELECT ccy_id, rate, expense_date FROM myexpense WHERE id=?', [(int) $this->id]
            ));
            if ($old && ((int) $old['ccy_id'] !== (int) $this->ccy_id || (float) $old['rate'] !== (float) $this->rate
                || $old['expense_date'] !== $this->expense_date)) {
                $attributes['rate_source'] = $this->currency === 'CHF' ? 'CHF' : 'manual';
                $attributes['rate_date'] = $attributes['expense_date'];
            }
        }
        return $attributes;
    }

    // The author is server-assigned on insert only. Keep it out of the editable CRUD fields.
    protected function sanitized_attributes_for_create()
    {
        global $database;
        $attributes = parent::sanitized_attributes_for_create();
        if (static::$table_name === 'myexpense' && (int) ($_SESSION['user_id'] ?? 0) > 0) {
            $attributes['created_by_user_id'] = (int) $_SESSION['user_id'];
            if (isset($this->rate_source, $this->rate_date)) {
                $attributes['rate_source'] = $database->escape_value($this->rate_source);
                $attributes['rate_date'] = $database->escape_value($this->rate_date);
            }
        }
        return $attributes;
    }

    protected function set_up_display()
    {

        $result = Currency::find_by_id($this->ccy_id);
        $this->currency = $result->currency;
        $this->rate_side = $result->rate_side;

        $result = MyExpensePerson::find_by_id($this->person_id);
        $this->person_name = $result->person_name;

        $result = MyExpenseType::find_by_id($this->expense_type_id);
        $this->expense_type = $result->expense_type;
        $this->side = $result->side;
        $this->category = $result->category;


        if ($this->side < 0 && $this->amount > 0) {
            $this->amount = -$this->amount;
        }
        if ($this->side > 0 && $this->amount < 0) {
            $this->amount = -$this->amount;
        }

        if ($this->cash < 1) {
            $this->is_cash = "No";
        } else {
            $this->is_cash = "Yes";
        }

        if (isset($this->amount) && is_numeric($this->rate) && (float) $this->rate > 0) {

            if ($this->rate_side == "Multiply") {
                $this->amountCHF = $this->amount * $this->rate;

            } else {
                $this->amountCHF = $this->amount / $this->rate;
            }
        }


        $this->document_lnk = $this->insert_link_document("/public/img/maman_document/");

    }


    public static function get_category_name($exp_type_ids)
    {
        if ($exp_type_ids == "1,3") {
            $cat = "Loan";
        } elseif ($exp_type_ids == "4,5") {
            $cat = "Gift";
        } elseif ($exp_type_ids == "6,7") {
            $cat = "Exclude";
        } else {
            $cat = "All";
        }

        return $cat;


    }

    public static function loan_category_options()
    {
        return [
            "All" => "All",
            "1,3" => "Loan",
            "4,5" => "Gift",
            "6,7" => "Exclude",
        ];
    }

    public static function normalize_loan_category($value, $default = "1,3")
    {
        $category = d((string) $value);
        $options = static::loan_category_options();

        if (array_key_exists($category, $options)) {
            return $category;
        }

        return array_key_exists($default, $options) ? $default : "1,3";
    }

    public static function loan_category_filter_from_request($default = "1,3")
    {
        return static::normalize_loan_category($_GET["type_category"] ?? $default, $default);
    }

    public static function normalize_sort_direction($value, $default = "DESC")
    {
        $direction = strtoupper((string) $value);

        if ($direction === "ASC" || $direction === "DESC") {
            return $direction;
        }

        return $default === "ASC" ? "ASC" : "DESC";
    }

    public static function positive_int_or_default($value, $default = 2)
    {
        $id = filter_var($value, FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);

        return $id === false ? (int) $default : (int) $id;
    }

    public static function show_document_from_request()
    {
        return ($_GET["show_hide_doc"] ?? "hide_doc") === "show_doc";
    }

    private static function normalize_id_list($value)
    {
        $ids = [];

        foreach (explode(",", (string) $value) as $id) {
            $id = filter_var(trim($id), FILTER_VALIDATE_INT, ["options" => ["min_range" => 1]]);
            if ($id !== false) {
                $ids[] = (int) $id;
            }
        }

        return implode(",", array_unique($ids));
    }

    public static function form_select_person()
    {

        global $Nav;

        $output = "";
        $currentPersonId = static::positive_int_or_default($_GET["person_id"] ?? 0, 0);
        $currentCategory = static::loan_category_filter_from_request();
        $currentSort = static::normalize_sort_direction($_GET["sort"] ?? "DESC");
        $showHideDoc = static::show_document_from_request() ? "show_doc" : "hide_doc";


        $sql = "SELECT t1.person_id,t2.person_name
        FROM " . static::$table_name . " AS t1
          INNER JOIN myexpense_person AS t2
            ON t1.person_id = t2.id 
            WHERE t2.close_person=0 
            GROUP BY t1.person_id,t2.person_name 
        ORDER BY MIN(t2.rank) ASC";


        $output .= " <div class='col-sm-5 form-inline'>";
        $output .= "<form name='xxx' method='get' action='" . h($_SERVER['PHP_SELF']) . "'>";

        if (User::is_admin()) {


            $output .= "<select class='form - control m - b' name='person_id'>";
            $results = static::find_by_sql($sql);
            if ($results) {
                if ($currentPersonId > 0) {
                    $myperson1 = MyExpensePerson::find_by_id($currentPersonId);
                    if ($myperson1) {
                        $output .= "<option selected value='" . h($currentPersonId) . "'>" . h($myperson1->person_name) . "</option>";
                    }
                }

                foreach ($results as $result) {
                    $myperson = MyExpensePerson::find_by_id($result->person_id);
                    if (!$myperson) {
                        continue;
                    }

                    $output .= "<option value='" . h($result->person_id) . "'>" . h($myperson->person_name) . "</option>";
                }

            }

            $output .= "</select>";

        }
        $output .= "<select class='form - control m - b' name='type_category'>";
        foreach (static::loan_category_options() as $value => $label) {
            $selected = $value === $currentCategory ? " selected" : "";
            $output .= "<option{$selected} value='" . h(u($value)) . "'>" . h($label) . "</option>";
        }

        $output .= "</select>";

        $output .= "<select class='form - control m - b' name='sort'>";
        foreach (["DESC", "ASC"] as $direction) {
            $selected = $direction === $currentSort ? " selected" : "";
            $output .= "<option{$selected} value='" . h(u($direction)) . "'>" . h($direction) . "</option>";
        }
        $output .= "</select>";


//        if(User::is_kamy()){
        $output .= "<select class='form - control m - b' name='show_hide_doc'>";
        $output .= "<option" . ($showHideDoc === "hide_doc" ? " selected" : "") . " value='" . h(u("hide_doc")) . "'>Hide</option>";
        $output .= "<option" . ($showHideDoc === "show_doc" ? " selected" : "") . " value='" . h(u("show_doc")) . "'>Show</option>";

        $output .= "</select>";

        if ($Nav->folder == "Inspinia") {
            $output .= "&nbsp;&nbsp;<a href='/public/loan_expense.php'>Loan</a>&nbsp;&nbsp;";
        } else {
            $output .= "&nbsp;&nbsp;<a href='/Inspinia/loan_exp.php'>Loan</a>&nbsp;&nbsp;";

        }


//        }


        $output .= "<button class='btn btn-primary' type='submit'>Get Person</button>";
        $output .= "</form>";
        $output .= "</div>";

        return $output;
    }

    public static function form_select_year()
    {
        $output = "";

        array_push(static::$db_fields, "Yr");
        $sql = "SELECT DISTINCT year(t1.expense_date) as Yr
        FROM " . static::$table_name . " AS t1
        ORDER BY year(t1.expense_date) DESC";
        $output .= "<form name='xxxx' method='get' action='" . h($_SERVER['PHP_SELF']) . "'>";
        $output .= "<select class='form - control m - b' name='Yr'>";


        $results = static::find_by_sql($sql);
        if ($results) {
            foreach ($results as $result) {
                $output .= "<option value='{$result->Yr}'>{$result->Yr}</option>";
            }

        }
        $output .= "</select>";

        $output .= "<button class='btn btn-primary' type='submit'>Get Year</button>";

        $output .= "</form>";


        return $output;

    }

    public static function aPerson(int $personId, $NOT = true, $exclude = "", $desc = "DESC", $show_doc = false, $is_button = false)
    {

        $output = "";
        $personId = static::positive_int_or_default($personId, 0);
        if ($personId < 1) {
            return $output;
        }
        $desc = static::normalize_sort_direction($desc);

        if ($NOT) {
            $newNot = "NOT";
        } else {
            $newNot = "";
        }

        if ($is_button) {
            $addCol = "<th class='text-center'></th>";
            $addCol .= "<th class='text-center'></th>";

        } else {
            $addCol = "";
        }

        $cat = static::loan_category_filter_from_request();
        $cat_name = static::get_category_name($cat);
        if ($cat == "All") {
            $and_type = "";
        } else {
            $and_type = " AND t1.expense_type_id IN ($cat) ";
        }


        $exclude = static::normalize_id_list($exclude);
        if ($exclude == "") {
            $and_exclude = "";
        } else {

            $and_exclude = " AND t1.id $newNot IN ($exclude) ";
        }


        $sql = "SELECT t1.id ,t1.person_id,t1.ccy_id,t2.person_name,t1.document,t1.comment,t1.expense_date,t1.amount,t1.cash,t1.rate,t1.expense_type_id,t1.amount * t1.rate AS amountCHF,t3.category
        FROM " . static::$table_name . " AS t1
          INNER JOIN myexpense_person AS t2
            ON t1.person_id = t2.id
           INNER JOIN myexpense_type AS t3  
            ON t1.expense_type_id=t3.id
        WHERE t1.person_id=?
        $and_type
        $and_exclude ORDER BY t1.id {$desc}";


        $table_class = Table::full_table_class();

//        $doc_view=$show_doc;

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>id" . "</th>
                          <th class='text-center'>Name" . "</th>
                          <th class='text-center'>Comment" . "</th>
                          <th class='text-center'>Date" . "</th>
                          <th class='text-center'>Ccy" . "</th>
                          <th class='text-center'>Amount CCY" . "</th>
                          <th class='text-center'>Fx" . "</th>
                          <th class='text-center'>Amt CHF" . "</th>
                          <th class='text-center'>Cash" . "</th>
                          <th class='text-center'>Type" . "</th>
                          <th class='text-center'>Category" . "</th>";


        if ($show_doc) {
//            if (User::is_kamy()) {
            $output .= "<th class='text-center'>Doc</th>";
//                        $output .=       "<th class='text-center'>Doc1</th>";
//            }
        }

        $output .= "{$addCol}";
        $output .= "</tr>";


        $results = static::find_by_sql_prepared($sql, [$personId], "i");
        if ($results) {

            foreach ($results as $result) {

                $result->set_up_display();

                $myperson = MyExpensePerson::find_by_id($result->person_id);
                $person = $myperson ? $myperson->person_name : "";

                $mytype = MyExpenseType::find_by_id($result->expense_type_id);
                $type = $mytype ? $mytype->expense_type : "";
                $categ = $mytype ? $mytype->category : "";


                $myCurrency = Currency::find_by_id($result->ccy_id);
                $ccy = $myCurrency ? $myCurrency->currency : "";


                $date = date_create($result->expense_date);
                $mydate = date_format($date, "d-M-Y");


                $output .= "<tr>";
                if (User::is_admin()) {
                    $lnk = "/public/admin/crud/data/edit_data.php?class_name=" . u(get_called_class()) . "&id=" . u($result->id);
                    $output .= "<td class='text-center'><a href='" . h($lnk) . "'>" . h($result->id) . "</a></td>";
                } else {
                    $output .= "<td class='text-center'>" . h($result->id) . "</td>";

                }
                $output .= "<td class='text-center'>" . h($person) . "</td>";
                $output .= "<td class='text-left'>" . h($result->comment) . "</td>";;
                $output .= "<td class='text-center' STYLE='white-space:nowrap;'>" . h($mydate) . "</td>";
                $output .= "<td class='text-center'>" . h($ccy) . "</td>";

                $output .= "<td class='text-right'>" . format_number($result->amount) . "</td>";
                $output .= "<td class='text-right'>" . h($result->rate) . "</td>";
                $output .= "<td class='text-right'>" . format_number($result->amountCHF) . "</td>";

                if ($result->cash == 1) {
                    $style = "style='color:blue;background-color:#EBF5FB;'";
                    $output .= "<td class='text-center' style='color:blue;background-color:#EBF5FB'><strong><i class='fa fa-check'></i></strong></td>";
                } else {
                    $style = "style='color:gray'";
//                    $output .= "<td class='text-right' {$style}><strong>" . $result->is_cash . "</strong></td>";
                    $output .= "<td style='color:blue;background-color:lavenderblush' class='text-center'>-</td>";

                }

                $output .= "<td class='text-center'>" . h($type) . "</td>";
                $output .= "<td class='text-center'>" . h($categ) . "</td>";

                if ($show_doc) {
//                    if (User::is_kamy()) {
                    $output .= "<td class='text-left'  STYLE='white-space:nowrap;'>{$result->document_lnk}</td>";
//                    $output .= "<td class='text-center'>{$result->document}</td>";
//                    }
                }
                if ($is_button) {
                    $href = clean_query_string("class_edit.php?class_name=" . u(get_called_class()) . "&id=" . u($result->id));
                    $output .= "<td class='text-center'><a class='btn btn-primary table-btn' style='width: 5em' href='" . h($href) . "'>Edit</a></td>";
                    $href = clean_query_string("class_delete.php?class_name=" . u(get_called_class()) . "&id=" . u($result->id));
                    $output .= "<td class='text-center'><a class='btn btn-danger table-btn' href='" . h($href) . "'>Delete</a></td>";

                }

                $output .= "</tr>";

                unset($ccy);
                unset($person);
            }
        }

        unset($results);


        $sql = "SELECT 
       SUM(CASE
        WHEN t2.rate_side = 'Multiply' THEN t1.amount * t1.rate
        ELSE t1.amount / t1.rate
    END) AS 'AmountCHF'
        FROM " . static::$table_name . " AS t1
          INNER JOIN currency AS t2
            ON t1.ccy_id = t2.id 
        WHERE t1.person_id=?
        $and_type
        $and_exclude";

        $sum = number_format((float)static::sum_field_where_by_sql_prepared($sql, [$personId], "i"), 2);


        $output .= "<tr>";
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= str_repeat("<td></td>", 4);
        $output .= "<td class='text-center'><strong>Total</strong></td>";
        $output .= "<td class='text-right'><strong>" . "CHF" . "</strong></td>";
        $output .= "<td class='text-right'><strong>" . $sum . "</strong></td>";
        $output .= "<td class='text-right'><strong>" . h($cat_name) . "</strong></td>";
        $output .= str_repeat("<td></td>", 1);
        $output .= "</tr>";
        $output .= "</table>";
        return $output;


    }


    public function send_email_testing($type = "updated")
    {
        global $logo;
        $mail = new MyPHPMailer();

        $kamy = User::find_by_username("kamy");

        $message = $logo . "<br><br>";

        $message .= "Geneva " . date("l d/m/Y") . " - " . date("H:i") . "<br><br>";


        $myperson = MyExpensePerson::find_by_id($this->person_id);

        if (!$myperson->authorized_user) {
//            return "";
        }

        $auth_users = explode(",", $myperson->authorized_user);
        $msg_user = "";

        foreach ($auth_users as $auth_user) {
            $user = User::find_by_username($auth_user);
            if (1 == 2) {
                if ($user) {
                    $mail->addAddress($user->email, $user->nom);
                    $msg_user .= $user->first_name . ",";
                }
            }
        }

        $mail->addAddress($kamy->email, $kamy->nom);
//        $mail->addBCC("kamy@ikamy.ch");
        $mail->Subject = "ikamy.ch ";

        if ($type == "updated") {
            $type_en = "updated";
            $type_fr = utf8_decode("Actualisation");
            $type_ptg = utf8_decode("atualizada");

        } elseif ($type == "added/created") {
            $type_en = "added/created";
            $type_fr = utf8_decode("Ajout / creation");
            $type_ptg = utf8_decode("adicionado / criado");
        } elseif ($type == "deleted") {
            $type_en = "deleted";
            $type_fr = utf8_decode("Suppressipn");
            $type_ptg = utf8_decode("apagada");
        }

        $languages = explode(",", $myperson->language);

        foreach ($languages as $language) {
            if ($language == "english" || $language == "en") {
                $type = $type_en;
                $notice = utf8_decode("Notice");
                $message .= "<b>Dear  {$msg_user} {$kamy->first_name},</b><br><br>";
                $lnk = "<a href= '" . SITE_URL . "/Inspinia/loan_exp.php'>Click here to access loan page</a>";
                $message .= "<p>We have {$type} the loan expense for {$this->person_name}<br><br>";
                $message .= " {$lnk}";
                $message .= "&nbsp;&nbsp;&nbsp;<span style='font-size: smaller'><i>You may need to login with your credential before</i></span> <br></p>";

            } elseif ($language == "french" || $language == "fr") {
                $type = utf8_decode($type_fr);
                $notice = utf8_decode("Notification");
                $message .= "<b>Cher(e)  {$msg_user} {$kamy->first_name},</b><br><br>";
                $lnk = "<a href= '" . SITE_URL . "/Inspinia/loan_exp.php'>" .
                    utf8_decode("Cliquer ici pour accèder page emprunt")
                    . "</a>";

                $message .= "<p>" .
                    utf8_decode(" {$type} de la table d'emprunt pour {$this->person_name}")
                    . "<br><br>";
                $message .= " {$lnk}";
                $message .= "&nbsp;&nbsp;&nbsp;<span style='font-size: smaller'><i>" .
                    utf8_decode("Il se peut que vous devez logger sur le site avant d'accèder à la page")
                    . "</i></span> <br></p>";

            } elseif ($language == "portuguese" || $language == "ptg") {
                $type = $type_ptg;
                $notice = utf8_decode("Notificação");
                $message .= "<b>" .
                    utf8_decode("Querida, Querido  {$msg_user} {$kamy->first_name},")
                    . "</b><br><br>";
                $lnk = "<a href= '" . SITE_URL . "/Inspinia/loan_exp.php?person_id=$this->person_id'>" .
                    utf8_decode("Clique aqui empréstimo para revisar")
                    . "</a>";

                $message .= "<p>" .
                    utf8_decode("Nós temos {$type} a despesa de empréstimo para {$this->person_name}")
                    . "<br><br>";
                $message .= " {$lnk}";
                $message .= "&nbsp;&nbsp;&nbsp;<span style='font-size: smaller'><i>" .
                    utf8_decode("Você pode precisar fazer o login com sua credencial antes")
                    . "</i></span> <br></p>";
            }

            $message .= $this->table_in_language($language);

            $message .= "<br><br><hr>";

            $mail->Subject .= "- {$notice}: {$this->person_name} - {$type}";

        }


        //Send HTML or Plain Text email
        $mail->isHTML(true);
        $mail->Body = $message;
        //   $mail->AltBody = "This is the plain text version of the email content";

        if (!$mail->send()) {
            echo "Mailer Error: " . $mail->ErrorInfo;
        }

        return $message . "";

    }


}


class ReportFinance extends MyExpense
{
//    public $category;

    protected static $id_person = 2;

    protected static $db_fields = ['id', 'amount', 'cash', 'ccy_id', 'rate', 'person_id', 'expense_type_id', 'expense_type', 'expense_date', 'comment', 'document', 'modification_time', 'currency', 'person_name', 'Yr', 'Mth', 'total', 'itemsCount', 'amountCHF', 'Amt_Pret', 'Amt_PretCHF', 'MthName'];

    protected static function excelExportButton($report, $id, $filename)
    {
        $href = "/Inspinia/loan_exp_2.php?report=" . rawurlencode((string)$report) . "&id=" . (int)$id . "&filename=" . (string)$filename;
        return "<a class='loan-export-btn' href='" . h($href) . "'><i class='fa fa-file-excel-o' aria-hidden='true'></i> Export Excel</a>";
    }

    public static function Report1($XLS = false, $what = "both")
    {
        $output = "";
        $style = "";
        $a = "";
        $criteria = "";
        $criteria2 = "";

        if (strtolower($what) == "positive") {
            $criteria = " and e.amount >= 0";
            $criteria2 = " and amount >= 0";
        } elseif (strtolower($what) == "negative") {
            $criteria = " and e.amount < 0";
            $criteria2 = " and amount < 0";
        } else {
            $criteria = "";
            $criteria2 = "";
        }


        if (!$XLS) {
            $filename = u("Pret-Rbt Mum Year Month");
//            $a = "<a href='/Inspinia/loan_exp_2.php?report=Report1&id=0'>Export Xl</a>";
            $a = static::excelExportButton("Report1", 0, $filename);
        }

//        $array_header = ["Year", "Month Name", "Mth", "No Item", "Amount CHF"];

        //  $tableName=static::$table_name;
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $output .= $a;

        $sql = "SELECT year(e.expense_date) as Yr, 
       monthname (e.expense_date) as MthName,
       month(e.expense_date) as Mth,COUNT(e.id) AS itemsCount,
       SUM(ROUND(e.amount * e.rate ,2)) AS amountCHF,
       
    
       SUM(e.amount)  as amount
         FROM {$tblname} as e
         INNER JOIN  myexpense_person as p ON e.person_id = p.id
         INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
         INNER JOIN  currency as c ON e.ccy_id = c.id
WHERE person_id = {$theid_person}   and(e.expense_type_id in (1,3)) $criteria
GROUP BY year(e.expense_date), month(e.expense_date), monthname(e.expense_date)
ORDER BY year(e.expense_date) DESC,month(e.expense_date) DESC";


        $table_class = Table::full_table_class();

        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Year" . "</th>
                          <th class='text-center'>Mth Name" . "</th>
                          <th class='text-center'>Mth No" . "</th>
                          <th class='text-center'>No Items" . "</th>
                          <th class='text-center'>Amount CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);

        if ($results) {

            foreach ($results as $result) {
                $output .= "<tr>";
                $output .= "<td class='text-center'>{$result->Yr}</td>";
                $output .= "<td class='text-center'>{$result->MthName}</td>";
                $output .= "<td class='text-center'>{$result->Mth}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";
//                 if( ((float) $result->amountCHF) < 0){$style="style='color:red'";} else {$style="";}
                $style = NumberFormatColor($result->amountCHF);
                $amount_format = number_format($result->amountCHF, 2);
                if ($XLS) {
                    $output .= "<td class='text-right' >" . $result->amountCHF . "</td>";
//                    $output .= "<td class='text-right' >" . $result->Amt_PretCHF . "</td>";
//                    $output .= "<td class='text-right' >" . $result->Amt_RbtCHF . "</td>";
                } else {
                    $output .= "<td class='text-right' $style >" . number_format($result->amountCHF, 2) . "</td>";
//                    $output .= "<td class='text-right' $style >" . number_format($result->Amt_PretCHF, 2) . "</td>";
//                    $output .= "<td class='text-right' $style >" . number_format($result->Amt_RbtCHF, 2) . "</td>";
                }
                $output .= "</tr>";
            }
        }

        unset($results);

        if (!$XLS) {
            $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = 2 $criteria2 ");
            $style = NumberFormatColor($sum);
            $sum = number_format($sum, 2);

            $output .= "<tr>";
            $output .= "<td class='text-center'><strong>Total</strong></td>";
            $output .= str_repeat("<td></td>", 3);

            $output .= "<td class='text-right' $style><strong>" . $sum . "</strong></td>";
            $output .= "</tr>";
        }

        $output .= "</table>";
        return $output;
    }

    public static function SQL1()
    {
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) as Yr,COUNT(e.id) AS itemsCount, SUM(e.amount) as amount,SUM(ROUND(e.amount * e.rate,2)) AS amountCHF
         FROM $tblname as e
         INNER JOIN  myexpense_person as p ON e.person_id = p.id
         INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
         INNER JOIN  currency as c ON e.ccy_id = c.id
WHERE person_id = $theid_person   and(e.expense_type_id in (1,3))
GROUP BY year(e.expense_date)
ORDER BY year(e.expense_date) DESC";

        return $sql;
    }

    public static function SQL2()
    {
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) as Yr,COUNT(e.id) AS itemsCount,
       SUM(ROUND(e.amount * e.rate,2)) AS amountCHF
         FROM $tblname as e
         INNER JOIN  myexpense_person as p ON e.person_id = p.id
         INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
         INNER JOIN  currency as c ON e.ccy_id = c.id
WHERE person_id = $theid_person and e.amount >=0   and(e.expense_type_id in (1,3))
GROUP BY year(e.expense_date)
ORDER BY year(e.expense_date) DESC";

        return $sql;
    }

    public static function SQL3()
    {
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) as Yr,COUNT(e.id) AS itemsCount,
       SUM(ROUND(e.amount * e.rate,2)) AS amountCHF
         FROM $tblname as e
         INNER JOIN  myexpense_person as p ON e.person_id = p.id
         INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
         INNER JOIN  currency as c ON e.ccy_id = c.id
WHERE person_id = $theid_person and e.amount < 0   and(e.expense_type_id in (1,3))
GROUP BY year(e.expense_date)
ORDER BY year(e.expense_date) DESC";

        return $sql;
    }


    public static function SQL4()
    {
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) AS Yr, month (e.expense_date) AS Mth,monthname (e.expense_date) as MthName,
       e.expense_date, e.id,e.amount,c.currency,ROUND(e.amount * e.rate,2) AS amountCHF,e.ccy_id,c.rate,e.expense_type_id,t.expense_type,e.comment,p.person_name,e.person_id ,e.cash 
 FROM $tblname as e
 INNER JOIN  myexpense_person as p ON e.person_id = p.id
 INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
 INNER JOIN  currency as c ON e.ccy_id = c.id
  WHERE person_id= $theid_person  and(e.expense_type_id in (1,3))
  ORDER BY e.id DESC;";

        return $sql;
    }

    public static function SQL4a()
    {
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) AS Yr, month (e.expense_date) AS Mth,monthname (e.expense_date) as MthName,
       e.expense_date, e.id,e.amount,c.currency,ROUND(e.amount * e.rate,2) AS amountCHF,e.ccy_id,c.rate,e.expense_type_id,t.expense_type,e.comment,p.person_name,e.person_id,e.cash 
    FROM $tblname as e
    INNER JOIN  myexpense_person as p ON e.person_id = p.id
    INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
    INNER JOIN  currency as c ON e.ccy_id = c.id
    WHERE person_id=$theid_person  and(e.expense_type_id in (1,3)) and e.cash=1  
    ORDER BY e.id DESC;";

        return $sql;
    }


    public static function SQL5()
    {
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) as Yr,COUNT(e.id) AS itemsCount,
       SUM(ROUND(e.amount * e.rate,2)) AS amountCHF
         FROM $tblname as e
         INNER JOIN  myexpense_person as p ON e.person_id = p.id
         INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
         INNER JOIN  currency as c ON e.ccy_id = c.id
    WHERE person_id = $theid_person and e.amount < 0   and(e.expense_type_id in (1,3)) and e.cash=1 
    GROUP BY year(e.expense_date)
    ORDER BY year(e.expense_date) DESC";

        return $sql;
    }

    public static function SQL6()
    {
        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) as Yr,COUNT(e.id) AS itemsCount,
       SUM(ROUND(e.amount * e.rate,2)) AS amountCHF
         FROM $tblname as e
         INNER JOIN  myexpense_person as p ON e.person_id = p.id
         INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
         INNER JOIN  currency as c ON e.ccy_id = c.id
    WHERE person_id = {$theid_person} and e.amount > 0   and(e.expense_type_id in (1,3)) and e.cash=1 
    GROUP BY year(e.expense_date)
    ORDER BY year(e.expense_date) DESC";


        return $sql;

    }


    public static function Report($No = 0, $XLS = false)
    {
        $output = "";
        $style = "";
        $a = "";

//        $array_header = ["Year", "Month Name", "Mth", "No Item", "Amount CHF"];

//        echo static::$table_name;
//        echo '<br>';

        if ($No === 1) {
            $sql = static::SQL1();
            $filename = u("Pret-Rbt Mum Year");

        } elseif ($No === 2) {
            $sql = static::SQL2();
            $filename = u("Pret Mum Year");
        } elseif ($No === 3) {
            $sql = static::SQL3();
            $filename = u("Rbt Mum Year");
        } elseif ($No === 4) {
            $sql = static::SQL5();
            $filename = u("Mum Year Cash Rbt");
        } elseif ($No === 5) {
            $sql = static::SQL6();
            $filename = u("Mum Year Cash Rbt");
        }

        if (!$XLS) {
//            $txt = "Prêt-Rbt Mum Year Month";
            $a = static::excelExportButton("Report", $No, $filename);
        }


        $table_class = Table::full_table_class();
        $output .= $a;
        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Year" . "</th>
                          <th class='text-center'>No Items" . "</th>
                          <th class='text-center'>Amount CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);

        if ($results) {

            foreach ($results as $result) {
                $output .= "<tr>";
                $output .= "<td class='text-center'>{$result->Yr}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";

                if (!$XLS) {
                    $output .= TD_NumberFormatColor($result->amountCHF, false);;
                } else {
                    $output .= "<td class='text-right'>" . (float)$result->amountCHF . "</td>";;
                }


                $output .= "</tr>";
            }
        }


        unset($results);

        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        if (!$XLS) {

            if ($No === 1) {
                $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person ");
            } elseif ($No === 2) {
                $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person and amount >= 0 ");
            } elseif ($No === 3) {
                $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person and amount <0 ");
            } elseif ($No === 4) {
                $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person and amount <0 and cash=1 ");
            } elseif ($No === 5) {
                $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person and amount >0 and cash=1 ");
            }


            $output .= "<tr>";
            $output .= "<td class='text-center'><strong>Total</strong></td>";
            $output .= str_repeat("<td></td>", 1);
            $output .= TD_NumberFormatColor($sum, true);
            $output .= "</tr>";
        }


        $output .= "</table>";
        return $output;
    }


    public static function SQL_Year($year = 2021)
    {

        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        $sql = "SELECT year(e.expense_date) as Yr,COUNT(e.id) AS itemsCount,
       SUM(ROUND(e.amount * e.rate,2)) AS amountCHF
         FROM $tblname as e
         INNER JOIN  myexpense_person as p ON e.person_id = p.id
         INNER JOIN  myexpense_type as t ON e.expense_type_id = t.id
         INNER JOIN  currency as c ON e.ccy_id = c.id
    WHERE (e.person_id = $theid_person )  and e.amount > 0 and year(e.expense_date)={$year}   and(e.expense_type_id in (1,3)) 
    GROUP BY year(e.expense_date)
    ORDER BY year(e.expense_date) DESC";

        return $sql;
    }


    public static function Spec_Exception($txt1 = 2021, $txt2 = "Choose something", $sum = 0, $XLS = false)
    {
        $output = "";

        $output .= "<tr>";
        $output .= "<td class='text-center'>{$txt1}</td>";
        $output .= "<td class='text-center'>{$txt2}</td>";

        if (!$XLS) {
            $output .= TD_NumberFormatColor($sum, false);;
        } else {
            $output .= (float)$sum;;
        }
        $output .= "<tr>";

        return $output;

    }

    public static function Report_YEAR($No = 0, $XLS = false, $year = 2024, $kamy_id = 25)
    {
        $output = "";
        $style = "";
        $a = "";

//        $year=2021;

        if ($No === 1) {
            $sql = static::SQL_Year($year);
            $filename = u("Mum $year");
        }

        if (!$XLS) {
            $a = static::excelExportButton("Report", $No, $filename);
        }


        $table_class = Table::full_table_class();
        $output .= $a;
        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>Year" . "</th>
                          <th class='text-center'>No Items" . "</th>
                          <th class='text-center'>Amount CHF" . "</th>
                          </tr>";

        $results = static::find_by_sql($sql);

        if ($results) {

            foreach ($results as $result) {
                $output .= "<tr>";
                $output .= "<td class='text-center'>{$result->Yr}</td>";
                $output .= "<td class='text-center'>{$result->itemsCount}</td>";

                if (!$XLS) {
                    $output .= TD_NumberFormatColor($result->amountCHF, false);;
                } else {
                    $output .= (float)$result->amountCHF;;
                }


                $output .= "</tr>";
            }
        }

        if ($No === 1) {

            if ($year == 2021 || $year == "2021") {
                $sum2 = static::sum_field_where($field = "amount * rate", " WHERE person_id = $kamy_id    ");
                $sum3 = 30000;
                $sum4 = 27700;

                $output .= static::Spec_Exception('2021', "kamy_2021", $sum2, $XLS);
                $output .= static::Spec_Exception('2021', "kamy_2021_BCG", $sum3, $XLS);
                $output .= static::Spec_Exception('2021', "kamy_2021_Donation", $sum4, $XLS);
            } elseif ($year == 2022 || $year == "2022") {
                $kamy_id = 21;
                $sum2 = static::sum_field_where($field = "amount * rate", " WHERE person_id = $kamy_id    ");
                $sum3 = 0;
                $sum4 = 0;
                $output .= static::Spec_Exception('2022', "kamy_2022", $sum2, $XLS);

            } elseif ($year == 2023 || $year == "2023") {
                $kamy_id = 24;
                $sum2 = static::sum_field_where($field = "amount * rate", " WHERE person_id = $kamy_id    ");
                $sum3 = 0;
                $sum4 = 0;
                $output .= static::Spec_Exception('2023', "kamy_2023", $sum2, $XLS);

            } elseif ($year == 2024 || $year == "2024") {
                $kamy_id = 25;
                $sum2 = static::sum_field_where($field = "amount * rate", " WHERE person_id = $kamy_id    ");
                $sum3 = 0;
                $sum4 = 0;
                $output .= static::Spec_Exception($year, "kamy_".$year, $sum2, $XLS);

            } elseif ($year == 2025 || $year == "2025") {
                $kamy_id = 26;
                $sum2 = static::sum_field_where($field = "amount * rate", " WHERE person_id = $kamy_id    ");
                $sum3 = 0;
                $sum4 = 0;
                $output .= static::Spec_Exception($year, "kamy_".$year, $sum2, $XLS);

            } elseif ($year == 2026 || $year == "2026") {
                $kamy_id = 28;
                $sum2 = static::sum_field_where($field = "amount * rate", " WHERE person_id = $kamy_id    ");
                $sum3 = 0;
                $sum4 = 0;
                $output .= static::Spec_Exception($year, "kamy_".$year, $sum2, $XLS);

            } else {
                $sum2 = 0;
                $sum3 = 0;
                $sum4 = 0;
            }

        }


        unset($results);


        $tblname = static::$table_name;
        $theid_person = static::$id_person;
        if (!$XLS) {

            if ($No === 1) {
                $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person and amount >0 and year(expense_date)=$year  ");

                $sum = $sum + $sum2 + $sum3 + $sum4;

            }


            $output .= "<tr>";
            $output .= "<td class='text-center'><strong>Total</strong></td>";
            $output .= str_repeat("<td></td>", 1);
            $output .= TD_NumberFormatColor($sum, true);
            $output .= "</tr>";
        }


        $output .= "</table>";
        return $output;
    }


    public static function Report4($XLS = false)
    {
        $output = "";
        $style = "";
        $a = "";


        $sql = static::SQL4();
        $filename = u("Pret-Rbt Mum All");

        if (!$XLS) {
//            $txt = "Prêt-Rbt Mum Year Month";
            $a = static::excelExportButton("Report4", 0, $filename);
        }


        $table_class = Table::full_table_class();
        $output .= $a;
        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>ID" . "</th>
                          <th class='text-center'>Year" . "</th>
                          <th class='text-center'>Mth" . "</th>
                          <th class='text-center'>MthName" . "</th>
                          <th class='text-center'>Exp Date" . "</th>                          
                          <th class='text-center'>Amount" . "</th>
                          <th class='text-center'>CCY" . "</th>                      
                          <th class='text-center'>Amount CHF" . "</th>
                          <th class='text-center'>Cash" . "</th>
                          <th class='text-center'>CCY ID" . "</th>
                          <th class='text-center'>RATE" . "</th>
                          <th class='text-center'>Exp type ID" . "</th>
                          <th class='text-center'>Exp type" . "</th>
                          <th class='text-center'>Comment" . "</th>
                          <th class='text-center'>Person Name" . "</th>
                          <th class='text-center'>Person Name ID" . "</th>
                          
                          
                          </tr>";

        $results = static::find_by_sql($sql);

        if ($results) {

            foreach ($results as $result) {
                $output .= "<tr>";
                if (User::is_admin()) {
                    $lnk = "/public/admin/crud/data/edit_data.php?class_name=" . (get_parent_class(static::class) ?: static::class) . "&id={$result->id}";
                    $output .= "<td class='text-center'><a href='{$lnk}'>{$result->id}</a></td>";
                } else {
                    $output .= "<td class='text-center'>{$result->id}</td>";

                }


                $output .= "<td class='text-center'>{$result->Yr}</td>";
                $output .= "<td class='text-center'>{$result->Mth}</td>";
                $output .= "<td class='text-center'>{$result->MthName}</td>";
                $output .= "<td class='text-center'>{$result->expense_date}</td>";


                if (!$XLS) {
                    $output .= TD_NumberFormatColor($result->amount, false);;
                } else {
                    $output .= "<td class='text-center'>" . (float)$result->amount . "</td>";;
                }
                $output .= "<td class='text-center'>{$result->currency}</td>";
                if (!$XLS) {
                    $output .= TD_NumberFormatColor($result->amountCHF, false);;
                } else {
                    $output .= "<td class='text-center'>" . (float)$result->amountCHF . "</td>";;
                }

                if ($result->cash == 1) {
//                  $output .= "<td class='text-center' style='color:blue;background-color:#EBF5FB'><strong>Yes</strong></td>";
                    if ($XLS) {
                        $output .= "<td class='text-center'>Yes</td>";
                    } else {
                        $output .= "<td class='text-center' style='color:blue;background-color:#EBF5FB'><strong><i class='fa fa-check'></i></strong></td>";
                    }

                } else {
                    $output .= $XLS ? "<td class='text-center'>No</td>" : "<td style='color:blue;background-color:lavenderblush' class='text-center'>-</td>";
                }

                $output .= "<td class='text-center'>{$result->ccy_id}</td>";


                $output .= "<td class='text-center'>{$result->rate}</td>";
                $output .= "<td class='text-center'>{$result->expense_type_id}</td>";
                $output .= "<td class='text-center'>{$result->expense_type}</td>";
                $output .= "<td class='text-center'>" . h($result->comment) . "</td>";
                $output .= "<td class='text-center'>{$result->person_name}</td>";
                $output .= "<td class='text-center'>{$result->person_id}</td>";

                $output .= "</tr>";
            }
        }

        unset($results);
        $tblname = static::$table_name;
        $theid_person = static::$id_person;
        if (!$XLS) {

            $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person ");

            $output .= "<tr>";
            $output .= "<td class='text-center'><strong>Total</strong></td>";
            $output .= str_repeat("<td></td>", 5);
            $output .= TD_NumberFormatColor($sum, true);
            $output .= "</tr>";
        }
        $output .= "</table>";
        return $output;
    }

    public static function Report4a($XLS = false)
    {
        $output = "";
        $style = "";
        $a = "";


        $sql = static::SQL4a();
        $filename = u("Pret-Rbt MumCash");

        if (!$XLS) {
//            $txt = "Prêt-Rbt Mum Year Month";
            $a = static::excelExportButton("Report4a", 0, $filename);
        }


        $table_class = Table::full_table_class();
        $output .= $a;
        $output .= "<table class='$table_class '>";
        $output .= "<tr>
                          <th class='text-center'>ID" . "</th>
                          <th class='text-center'>Year" . "</th>
                          <th class='text-center'>Mth" . "</th>
                          <th class='text-center'>MthName" . "</th>
                          <th class='text-center'>Exp Date" . "</th>                          
                          <th class='text-center'>Amount" . "</th>
                          <th class='text-center'>CCY" . "</th>                      
                          <th class='text-center'>Amount CHF" . "</th>
                          <th class='text-center'>Cash" . "</th>
                          <th class='text-center'>CCY ID" . "</th>
                          <th class='text-center'>RATE" . "</th>
                          <th class='text-center'>Exp type ID" . "</th>
                          <th class='text-center'>Exp type" . "</th>
                          <th class='text-center'>Comment" . "</th>
                          <th class='text-center'>Person Name" . "</th>
                          <th class='text-center'>Person Name ID" . "</th>
                          
                          
                          </tr>";

        $results = static::find_by_sql($sql);

        if ($results) {

            foreach ($results as $result) {
                $output .= "<tr>";
                if (User::is_admin()) {
                    $lnk = "/public/admin/crud/data/edit_data.php?class_name=" . (get_parent_class(static::class) ?: static::class) . "&id={$result->id}";
                    $output .= "<td class='text-center'><a href='{$lnk}'>{$result->id}</a></td>";
                } else {
                    $output .= "<td class='text-center'>{$result->id}</td>";

                }


                $output .= "<td class='text-center'>{$result->Yr}</td>";
                $output .= "<td class='text-center'>{$result->Mth}</td>";
                $output .= "<td class='text-center'>{$result->MthName}</td>";
                $output .= "<td class='text-center'>{$result->expense_date}</td>";


                if (!$XLS) {
                    $output .= TD_NumberFormatColor($result->amount, false);;
                } else {
                    $output .= "<td class='text-center'>" . (float)$result->amount . "</td>";;
                }
                $output .= "<td class='text-center'>{$result->currency}</td>";
                if (!$XLS) {
                    $output .= TD_NumberFormatColor($result->amountCHF, false);;
                } else {
                    $output .= "<td class='text-center'>" . (float)$result->amountCHF . "</td>";;
                }

                if ($result->cash == 1) {
//                    $output .= "<td class='text-center' style='color:blue;background-color:#EBF5FB'><strong>Yes</strong></td>";
                    if ($XLS) {
                        $output .= "<td class='text-center'>Yes</td>";
                    } else {
                        $output .= "<td class='text-center' style='color:blue;background-color:#EBF5FB'><strong><i class='fa fa-envelope'></i></strong></td>";
                    }
                } else {
                    $output .= "<td class='text-center'>No</td>";
                }

                $output .= "<td class='text-center'>{$result->ccy_id}</td>";


                $output .= "<td class='text-center'>{$result->rate}</td>";
                $output .= "<td class='text-center'>{$result->expense_type_id}</td>";
                $output .= "<td class='text-center'>{$result->expense_type}</td>";
                $output .= "<td class='text-center'>" . h($result->comment) . "</td>";
                $output .= "<td class='text-center'>{$result->person_name}</td>";
                $output .= "<td class='text-center'>{$result->person_id}</td>";

                $output .= "</tr>";
            }
        }

        unset($results);

        $tblname = static::$table_name;
        $theid_person = static::$id_person;

        if (!$XLS) {

            $sum = static::sum_field_where($field = "amount * rate", " WHERE person_id = $theid_person and cash=1 ");

            $output .= "<tr>";
            $output .= "<td class='text-center'><strong>Total</strong></td>";
            $output .= str_repeat("<td></td>", 5);
            $output .= TD_NumberFormatColor($sum, true);
            $output .= "</tr>";
        }
        $output .= "</table>";
        return $output;
    }

}

class MyExpenseMum extends MyExpense
{

    public static $get_form_element = ['amount', 'cash', 'comment', 'document', 'person_id', 'expense_type_id', 'expense_date', 'ccy_id', 'rate', 'modification_time'];

//    public static $page_manage = "/public/admin/crud/ajax/manage_ajax.php?class_name=MyExpenseMum"; // "new_link.php
    public static $page_manage = "/public/admin/crud/data/manage_data.php?class_name=MyExpenseMum"; // "new_link.php
    public static $page_new = "/public/admin/crud/ajax/new_ajax.php?class_name=MyExpenseMum"; // "new_link.php";
//    public static $page_edit = "/public/admin/crud/ajax/edit_ajax.php?class_name=MyExpenseMum"; //  "edit_link.php";
    public static $page_edit = "/public/admin/crud/data/edit_data.php?class_name=MyExpenseMum"; //  "edit_link.php";
    public static $page_delete = "/public/admin/crud/ajax/delete_ajax.php?class_name=MyExpenseMum"; //  "delete_link.php";

    public static $form_default_value = [
        "expense_date" => "now()",
        "modification_time" => "nowtime()",
        "amount" => "0",
        "person_id" => "2",
        "expense_type_id" => "1",
        "ccy_id" => "1",
//        "currency"=>"CHF",
        "rate" => "1",
        "comment" => "Cs Mum Payt Fact"


    ];

}


class MyExpenseCaroline extends ReportFinance
{

    protected static $table_name = "myexpensecaroline";

    public static $id_person = 2;
//    public static $get_form_element = array('amount', 'cash', 'comment', 'document', 'person_id', 'expense_type_id', 'expense_date', 'ccy_id', 'rate', 'modification_time');
//
    public static $get_form_element = ['amount', 'cash', 'expense_type_id', 'comment', 'document', 'expense_date', 'ccy_id', 'rate', 'modification_time'];

    public static $page_name = "Caroline Transaction Mum";

    public static $page_manage = "/public/admin/crud/data/manage_data.php?class_name=MyExpenseMumCaroline";
//    public static $page_new = "/public/admin/crud/ajax/new_ajax.php?class_name=MyExpenseMumCaroline";
//    public static $page_edit = "/public/admin/crud/ajax/edit_ajax.php?class_name=MyExpenseMumCaroline";
//    public static $page_delete = "/public/admin/crud/ajax/delete_ajax.php?class_name=MyExpenseMumCaroline";

    public static $page_new = "/public/admin/crud/data/new_data.php?class_name=MyExpenseMumCaroline";
    public static $page_edit = "/public/admin/crud/data/edit_data.php?class_name=MyExpenseMumCaroline";
    public static $page_delete = "/public/admin/crud/data/delete_data.php?class_name=MyExpenseMumCaroline";


    public static $form_default_value = [
        "expense_date" => "now()",
        "modification_time" => "nowtime()",
        "amount" => "0",
        //       "person_id" => "22",
        "expense_type_id" => "1",
        "ccy_id" => "2",
//        "currency"=>"CHF",
        "rate" => "1",
        "comment" => "Mum"


    ];


    protected function set_up_display()
    {
        $this->person_id = 22;
        parent::set_up_display();


    }

    public static function table_nav_additional()
    {

        if (User::is_admin()) {
            $output = "</a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpensePerson::$page_new . "\">Add New Person " . " </a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpenseType::$page_new . "\">Add New Type " . " </a></a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpensePerson::$page_manage . "\">View Person " . " </a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpenseType::$page_manage . "\">View Type " . " </a>";
        }


        $output .= "<a  class=\"btn btn-info\"  href=\"" . "/Inspinia/loan_exp.php" . "\">Mum " . " </a>";

        return $output;
    }

}


class MyExpenseMumPost extends MyExpenseMum
{

    protected static $table_name = "myexpensemumpost";

    public static $id_person = 2;
//    public static $get_form_element = array('amount', 'cash', 'comment', 'document', 'person_id', 'expense_type_id', 'expense_date', 'ccy_id', 'rate', 'modification_time');
//
//    public static $get_form_element = array('amount', 'cash', 'expense_type_id', 'comment', 'document', 'expense_date', 'ccy_id', 'rate', 'modification_time');

    public static $page_name = "Mum Postfinance  ";

    public static $page_manage = "/public/admin/crud/data/manage_data.php?class_name=MyExpenseMumPost";
//    public static $page_new = "/public/admin/crud/ajax/new_ajax.php?class_name=MyExpenseMumPost";
//    public static $page_edit = "/public/admin/crud/ajax/edit_ajax.php?class_name=MyExpenseMumPost";
//    public static $page_delete = "/public/admin/crud/ajax/delete_ajax.php?class_name=MyExpenseMumPost";

    public static $page_new = "/public/admin/crud/data/new_data.php?class_name=MyExpenseMumPost";
    public static $page_edit = "/public/admin/crud/data/edit_data.php?class_name=MyExpenseMumPost";
    public static $page_delete = "/public/admin/crud/data/delete_data.php?class_name=MyExpenseMumPost";


//    public static $form_default_value = array(
//        "expense_date" => "now()",
//        "modification_time" => "nowtime()",
//        "amount" => "0",
//        "person_id" => "2",
//        "expense_type_id" => "1",
//        "ccy_id" => "2",
////        "currency"=>"CHF",
//        "rate" => "1",
//        "comment" => "Mum post finance"
//
//
//    );
//
//
//    protected function set_up_display()
//    {
//        $this->person_id = 2;
//        parent::set_up_display();
//    }

    public static function table_nav_additional()
    {

        if (User::is_admin()) {
            $output = "</a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpensePerson::$page_new . "\">Add New Person " . " </a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpenseType::$page_new . "\">Add New Type " . " </a></a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpensePerson::$page_manage . "\">View Person " . " </a><span>&nbsp;</span>";
            $output .= "<a  class=\"btn btn-primary\"  href=\"" . MyExpenseType::$page_manage . "\">View Type " . " </a>";
        }


        $output .= "<a  class=\"btn btn-info\"  href=\"" . "/Inspinia/loan_exp.php" . "\">Mum " . " </a>";

        return $output;
    }

}
