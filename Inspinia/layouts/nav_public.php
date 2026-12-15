<style>
    .navbar .ikamy-nav-brand-logo {
        padding-top: 9px !important;
        padding-bottom: 9px !important;
        line-height: 32px;
    }

    .ikamy-nav-brand-logo .ikamy-logo-inline {
        display: block !important;
    }
</style>

<div class="row border-bottom white-bg">
    <nav class="navbar navbar-static-top" role="navigation">
        <div class="navbar-header">
            <button aria-controls="navbar" aria-expanded="false" data-target="#navbar" data-toggle="collapse"
                    class="navbar-toggle collapsed" type="button">
                <i class="fa fa-reorder"></i>
            </button>
            <a href="<?php echo $Nav->path_admin; ?>index.php" style="background-color: honeydew"
               class="navbar-brand ikamy-nav-brand-logo"><?php echo LOGO; ?></a>
            <?php include LIB_PATH . DS . 'ui_language_menu.php'; ?>
        </div>
        <div class="navbar-collapse collapse" id="navbar">
            <ul class="nav navbar-nav">
                <li class="">
                    <a aria-expanded="false" role="button" href="<?php echo $Nav->path_admin; ?>index.php">Admin </a>
                </li>


                <li>
                    <a aria-expanded="false" role="button"
                       href="<?php echo $Nav->path_public; ?>myLinks.php?category=Others"><?php echo ikamy_te('Links'); ?></a>
                </li>

                <li><a href="/jeux/"><?php echo h(ikamy_tr('Games', 'Jeu')); ?></a></li>

                <?php if (User::is_admin()) { ?>


                    <li class="dropdown">
                        <a aria-expanded="false" role="button" href="#" class="dropdown-toggle" data-toggle="dropdown">
                            Public <span class="caret"></span></a>
                        <ul role="menu" class="dropdown-menu">
                            <li><a href="<?php echo $Nav->path_admin; ?>minor.php"><?php echo ikamy_te('Minor'); ?></a></li>
                        </ul>
                    </li>
                <?php } ?>


                <?php
                echo $Nav->public_menu("public_gallery");

                //                if (User::is_djamila()) {
                //                    echo $Nav->menu_item('', 'Djamila', 'index_gallery12.php', 'public');
                //                }

                ?>

                <?php if (User::is_bralia() || User::is_djamila()) { ?>

                    <li class="dropdown">
                        <a aria-expanded="false" role="button" href="#" class="dropdown-toggle" data-toggle="dropdown">
                            <?php echo ikamy_te('Friend'); ?> <span class="caret"></span></a>
                        <ul role="menu" class="dropdown-menu">
                            <?php
                            echo $Nav->menu_item('', 'Xavier', 'index_gallery18_xavier.php', 'public');

                            echo $Nav->menu_item('', 'Xavier', 'index_gallery18_xavier.php', 'public');

                            if (User::is_bralia()) {
                                echo $Nav->menu_item('', 'Bralia', 'index_gallery6.php', 'public');
                                echo $Nav->menu_item('', 'Chat Bralia', 'chat.php', 'public');
                            }

                            if (User::is_djamila()) {
                                echo $Nav->menu_item('', 'Djamila', 'index_gallery12.php', 'public');
                                echo $Nav->menu_item('', 'Chat Djam', 'chat_djamila.php', 'public');
                            }

                            ?>

                        </ul>
                    </li>
                <?php } ?>

                <?php
                require_once LIB_PATH . '/loan_exp_people.php';
                $show_loan_list = User::is_admin() || loan_exp_has_delegated_access($loan_permissions ?? null);
                if ($show_loan_list || User::is_caroline() || User::is_weslley()) {
                    ?>

                    <li class="dropdown">
                        <a aria-expanded="false" role="button" href="#" class="dropdown-toggle" data-toggle="dropdown">
                            <?php echo ikamy_te('Loan'); ?> <span class="caret"></span></a>
                        <ul role="menu" class="dropdown-menu">
                            <?php
                            if ($show_loan_list) {
                                echo $Nav->menu_item('', 'Loan', 'loan_exp.php', 'public');
                                if (User::is_admin() || User::is_caroline_only()) {
                                    echo $Nav->menu_item('', 'Help', 'loan_help.php', 'public');
                                }
                            }
                            if (User::is_caroline() || User::is_weslley()) {
                                echo $Nav->menu_item('', 'Mum PostFinance', 'loan_exp_post.php', 'public');
                            }

                            if (User::is_caroline()) {
                                echo $Nav->menu_item('', 'Mum', 'loan_exp_1.php', 'public');

                                echo "<li><a href=\"" . SITE_URL . "/public/admin/crud/ajax/new_ajax.php?class_name=MyExpenseCaroline\">New Expense or Credit</a></li>";

                                echo "<li><a href=\"" . SITE_URL . "/public/admin/crud/ajax/manage_ajax.php?class_name=MyExpenseCaroline\">Manage Data</a></li>";

//                                echo "<li><a href=\"https://www.ikamy.ch/public/admin/crud/ajax/manage_ajax.php?class_name=MyExpense\">Test Caro false MyExpense</a></li>";


                            }


                            ?>


                        </ul>
                    </li>
                <?php } ?>


                <!--
                <li class="dropdown">
                    <a aria-expanded="false" role="button" href="#" class="dropdown-toggle" data-toggle="dropdown"> Menu item <span class="caret"></span></a>
                    <ul role="menu" class="dropdown-menu">
                        <li><a href="<?php /*echo $path;*/ ?>">Menu item</a></li>
                        <li><a href="<?php /*echo $path;*/ ?>">Menu item</a></li>
                        <li><a href="<?php /*echo $path;*/ ?>">Menu item</a></li>
                        <li><a href="<?php /*echo $path;*/ ?>">Menu item</a></li>
                    </ul>
                </li>-->

            </ul>
            <ul class="nav navbar-top-links navbar-right">

                <?php
                if (isset($_SESSION["user_id"])) {
                    echo Chat::get_chat();
                    echo Notification::get_notification();

//                echo "<li><a href='{$path_admin}logout.php'><i class=\"fa fa-sign-out\"></i> $user->username</a></li>";
                    ?>


                    <li class="dropdown">
                        <a aria-expanded="false" role="button" href="#" class="dropdown-toggle" data-toggle="dropdown">
                            <?php
                            if (isset($user)) {
                                echo $user->username;
                            }


                            ?>
                            <span class="caret"></span></a>
                        <ul role="menu" class="dropdown-menu">
                            <?php

                            echo $Nav->menu_item('', "<span style='margin-right: 20%'><i class='fa fa-user'></i></span>Profile", 'profile.php', 'public');
                            echo $Nav->menu_item('', '<span style=\'margin-right: 20%\'><i class=\'fa fa-sign-out\'></i></span>logout', 'logout.php', 'admin');

                            ?>
                        </ul>
                    </li>


                    <?php
                    echo "<span> <img class='img-circle'  src='{$user->user_path_and_placeholder()}' alt='{$user->username}' style='width:3em; height:3em;' > </span>";


                } else {
                    echo "<li><a href='{$Nav->path_admin}register.php'><i class=\"fa fa-r\"></i>Register</a></li>";
                    echo "<li><a href='{$Nav->path_admin}login.php'><i class=\"fa fa-sign-in\"></i> Log in</a></li>";

                    $img_path = SITE_ROOT . DS . $folder_project_name . DS . 'img' . DS;
                    if (file_exists($img_path . 'no_user.jpg')) {
                        echo "<span><img class='img-circle' src='{$path}img/no_user.jpg' alt='image' style='width:2em;height:2em;'></span>";
                    }

                }


                ?>

            </ul>
        </div>
    </nav>
</div>

