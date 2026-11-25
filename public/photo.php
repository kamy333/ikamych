<?php
require_once('../includes/initialize.php');
$session->confirmation_protected_page();
if (User::is_employee() || User::is_secretary() || User::is_visitor()) {
    redirect_to('index.php');
}

$photo_id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT, [
    'options' => ['min_range' => 1],
]);

if ($photo_id === false || $photo_id === null) {
    $session->message("The photo was not selected");
    redirect_to("index.php");
}

$photo = Photo::find_by_id($photo_id);

if (!$photo) {
    $session->message("This photo does not exist or has been removed");
    redirect_to("index.php");
}

?>

    <!---->
<?php //include("admin/includes/header.php"); ?>
    <!---->
    <!--        --><?php //include("includes/header.php"); ?>

<?php $layout_context = "admin"; ?>
<?php $active_menu = "admin" ?>
<?php $stylesheets = "" //custom_form  ?>
<?php $fluid_view = false; ?>
<?php $javascript = "form_admin" ?>
<?php $sub_menu = false ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "header.php") ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "nav.php") ?>
<?php echo isset($valid) ? $valid->form_errors() : "" ?>
<?php if (isset($message)) {
    echo $message;
} ?>


<?php if(isset($_SESSION["user_id"])) {$user=User::find_by_id($_SESSION['user_id']);} else {$user="";} ?>
   <?php



   if(isset($_POST['submit']) && request_is_same_domain()){

       if (!csrf_token_is_valid() || !csrf_token_is_recent()) {
           $message = "Sorry, request was not valid.";
       } else {
           $author = trim((string)($_POST['author'] ?? ''));
           $body = trim((string)($_POST['body'] ?? ''));

           $new_comment=Comment::create_comment($photo->id,$author,$body);
           if($new_comment &&$new_comment->save()){
               redirect_to("photo.php?id=" . u($photo->id));
           } else {
               $message="not able to save comment";
           }
       }

 } else {
       $message="";
       $body="";
       $author="";
   }


$comments=Comment::find_the_comment($photo->id);

   ?>



        <div class="row">

            <!-- Blog Post Content Column -->
            <div class="col-lg-12 col-md-12">

                <!-- Blog Post -->

                <!-- Title -->
                <h1><?php echo h($photo->title); ?></h1>

                <!-- Author -->
                <p class="lead"><?php echo h($photo->caption); ?>
                    by <a href="#"><?php echo is_object($user) ? h($user->fullname()) : ''; ?></a>
                </p>

                <hr>

                <!-- Date/Time -->
                <p><span class="glyphicon glyphicon-time"></span> Posted on August 24, 2013 at 9:00 PM</p>

                <hr>


                <!-- Preview Image -->
                <img class="img-responsive" src="<?php echo h(str_replace("../","",$photo->picture_path())) ;
                ?>" alt="">

                <hr>

                <!-- Post Content -->
                <p class="lead"><?php echo h($photo->description) ?></p>


                <hr>

                <!-- Blog Comments -->

                <!-- Comments Form -->

<div class="row">
    <div class="col-md-8">
        <div class="well">
            <h4><?php echo ikamy_te('Leave a Comment:'); ?></h4>
            <form role="form" method="post">
                <?php echo csrf_token_tag(); ?>
                <div class="form-group">
                    <label for="author"><?php echo ikamy_te('Author'); ?></label>
                    <input class="form-control" type="text" name="author" id="author">
                </div>


                <div class="form-group">
                    <textarea name="body" class="form-control" rows="3" title=""></textarea>
                </div>
                <button type="submit" name="submit" class="btn btn-primary"><?php echo ikamy_te('Submit'); ?></button>
            </form>
        </div>


        <hr>

        <!-- Posted Comments -->

                <!-- Comment -->

                <?php foreach($comments as $comment) : ?>
                <div class="media">
                    <a class="pull-left" href="#">
                        <img class="media-object" src="http://placehold.it/64x64" alt="">
                    </a>
                    <div class="media-body">
                        <h4 class="media-heading"><?php echo h($comment->author); ?>
<!--                            <small>August 25, 2014 at 9:30 PM</small>-->
                            <small><?php echo h(date("d i Y @ H\\hi", strtotime($comment->input_date)))   ;// ?></small>
                        </h4>
                     <?php echo h($comment->body); ?>
                    </div>
                </div>

                <?php endforeach; ?>
</div>
</div>
            </div>

            <?php
            $show=false;
            if($show){
    ?>



            <!-- Blog Sidebar Widgets Column -->
            <div class="col-md-4">

                <!-- Blog Search Well -->
                <div class="well">
                    <h4><?php echo ikamy_te('Blog Search'); ?></h4>
                    <div class="input-group">
                        <input type="text" class="form-control">
                        <span class="input-group-btn">
                            <button class="btn btn-default" type="button">
                                <span class="glyphicon glyphicon-search"></span>
                        </button>
                        </span>
                    </div>
                    <!-- /.input-group -->
                </div>

                <!-- Blog Categories Well -->
                <div class="well">
                    <h4><?php echo ikamy_te('Blog Categories'); ?></h4>
                    <div class="row">
                        <div class="col-lg-6">
                            <ul class="list-unstyled">
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                            </ul>
                        </div>
                        <div class="col-lg-6">
                            <ul class="list-unstyled">
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                                <li><a href="#"><?php echo ikamy_te('Category Name'); ?></a>
                                </li>
                            </ul>
                        </div>
                    </div>
                    <!-- /.row -->
                </div>

                <!-- Side Widget Well -->
                <div class="well">
                    <h4>Side Widget Well</h4>
                    <p>Lorem ipsum dolor sit amet, consectetur adipisicing elit. Inventore, perspiciatis adipisci accusamus laudantium odit aliquam repellat tempore quos aspernatur vero.</p>
                </div>

            </div>

                <?php } ?>
        </div>
        <!-- /.row -->

        <hr>

<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "footer.php") ?>

    <!--        --><?php //include("includes/footer.php"); ?>
