<div id="page-wrapper" class="gray-bg">
    <div class="row border-bottom">
        <nav class="navbar navbar-static-top" role="navigation" style="margin-bottom: 0">
            <div class="navbar-header">
                <a class="navbar-minimalize minimalize-styl-2 btn btn-primary " href="#"><i class="fa fa-bars"></i> </a>
                <form role="search" class="navbar-form-custom"
                      action="<?php echo $Nav->path_admin; ?>search_results.php">
                    <div class="form-group">
                        <label for="top-search"></label><input type="text" placeholder="<?php echo ikamy_te('Search for something...'); ?>"
                                                               class="form-control" name="top-search" id="top-search">
                    </div>
                </form>
            </div>
            <ul class="nav navbar-top-links navbar-right">
                <li><?php include LIB_PATH . DS . 'ui_language_menu.php'; ?></li>
                <li>
                    <span class="m-r-sm text-muted welcome-message"><?php echo ikamy_te('Welcome to'); ?> <?php echo $logo; ?>.</span>
                </li>


                <?php if ($session->is_logged_in()) { ?>
                    <?php echo Chat::get_chat(); ?>


                <?php } // end of message chat when $session->is_logged_in() ?>

                <?php echo Notification::get_notification(); ?>


                <?php
                if ($session->is_logged_in()) {
                    echo "<li><a href='{$Nav->path_admin}index.php'><i class=\"fa fa-home\"></i> " . ikamy_te('Home') . "</a></li>";

                    echo "<li><a href='{$Nav->path_admin}logout.php'><i class=\"fa fa-sign-out\"></i> " . ikamy_te('Log out') . "</a></li>";

                } else {
                    echo "<li><a href='{$Nav->path_admin}index.php'><i class=\"fa fa-home\"></i> " . ikamy_te('Home') . "</a></li>";

                    if ($active_menu_clean !== 'login') {
                        echo "<li><a href='{$Nav->path_admin}login.php'><i class=\"fa fa-sign-in\"></i> " . ikamy_te('Log in') . "</a></li>";
                    }

                }
                ?>


                <li>
                    <a class="right-sidebar-toggle">
                        <i class="fa fa-tasks"></i>
                    </a>
                </li>
            </ul>

        </nav>
    </div>


