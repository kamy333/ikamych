

<style>
    body {
        padding-bottom: 24px;
    }

    .ikamy-inspinia-footer {
        min-height: 22px;
        height: 22px;
        margin: 0;
        padding: 2px 12px;
        background: rgba(248, 250, 252, 0.96);
        border-top: 1px solid #d8e0ea;
        color: #64748b;
        font-size: 11px;
        line-height: 18px;
        z-index: 500;
    }

    .ikamy-inspinia-footer img {
        max-height: 18px;
        width: auto;
        vertical-align: middle;
    }

    @media (max-width: 767px) {
        body {
            padding-bottom: 0;
        }

        .ikamy-inspinia-footer {
            display: none !important;
        }
    }
</style>

<div class="row nav navbar-fixed-bottom ikamy-inspinia-footer">
    <div class="pull-right">

    </div>
    <div class="text-center">
        <strong></strong><?php echo $logo; ?> &copy; 2014-<?php echo date("Y");?>

    </div>
</div>

</div>
</div>



<!-- Mainly scripts -->
<script src="js/jquery-2.1.1.js"></script>
<script src="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/js/select2.min.js"></script>
<script src="js/bootstrap.min.js"></script>
<script src="js/plugins/metisMenu/jquery.metisMenu.js"></script>
<script src="js/plugins/slimscroll/jquery.slimscroll.min.js"></script>

<!-- Custom and plugin javascript -->
<script src="js/inspinia.js"></script>
<script src="js/plugins/pace/pace.min.js"></script>


<!-- Flot -->
<!--<script src="js/plugins/flot/jquery.flot.js"></script>-->
<!--<script src="js/plugins/flot/jquery.flot.tooltip.min.js"></script>-->
<!--<script src="js/plugins/flot/jquery.flot.resize.js"></script>-->

<!-- ChartJS-->
<!--<script src="js/plugins/chartJs/Chart.min.js"></script>-->

<!-- Peity -->
<!--<script src="js/plugins/peity/jquery.peity.min.js"></script>-->
<!-- Peity demo -->
<!--<script src="js/demo/peity-demo.js"></script>-->

<?php //--------------------------------------------------------------------------------- ?>
<?php if (!empty($usesBlueimpGallery)) {
    include __DIR__ . '/../layouts_addon/js_php/blueimpVideo.php';
} ?>
<?php $pages=['index_gallery','index_video','index_gallery2','index_gallery3','index_gallery4','index_gallery5','index_gallery6','index_gallery7'] ?>
<?php if(in_array($active_menu_clean,$pages) ) { ?>
    <script>
        $(".hover_img").mouseover(function() {
            $(this).css("width","5em");
            $(this).css("height","5em");

        }).mouseout(function() {
            $(this).css("width","3em");
            $(this).css("height","3em");
        });

    </script>
<?php } unset($pages) ?>


<?php //--------------------------------------------------------------------------------- ?>
<?php $pages=['index','index_gallery4'] ?>
<?php if(in_array($active_menu_clean,$pages) ) { ?>
    <script>
        // Never advance a hidden carousel: each slide becoming active loads a new photo.
        document.querySelectorAll('.carousel').forEach(function (carousel) {
            const slides = $(carousel).carousel({interval: 3000}).carousel('pause');
            let visible = !('IntersectionObserver' in window);
            function update() {
                slides.carousel(visible && !document.hidden ? 'cycle' : 'pause');
            }
            if ('IntersectionObserver' in window) {
                new IntersectionObserver(function (entries) {
                    visible = entries[entries.length - 1].isIntersecting;
                    update();
                }).observe(carousel);
            }
            document.addEventListener('visibilitychange', update);
            update();
        });
    </script>

    <!-- Toastr -->
    <script src="<?php echo $path;?>js/plugins/toastr/toastr.min.js"></script>
<?php include (SITE_ROOT.DS.$folder_project_name.DS.'layouts_addon'.DS."js_php".DS.'toastr.php');?>


<?php } unset($pages) ?>
<?php //--------------------------------------------------------------------------------- ?>

<?php $pages=['profile'] ?>
<?php if(in_array($active_menu_clean,$pages) ) { ?>

    <script src="<?php echo $path;?>myjs/profile.js"></script>
    <script src="<?php echo $path; ?>myjs/profile2.js"></script>


<?php } unset($pages) ?>


<?php $pages=['chat'] ?>
<?php if(in_array($active_menu_clean,$pages) ) { ?>

<!--    --><?php //include (SITE_ROOT.DS.$folder_project_name.DS.'layouts_addon'.DS."js_php".DS.'chat.php');?>
    <script src="js/plugins/summernote/summernote.min.js"></script>

    <script>
        $(document).ready(function(){

            $('.summernote').summernote();

        });
        var edit = function() {
            $('.click2edit').summernote({focus: true});
        };
        var save = function() {
            var aHTML = $('.click2edit').code(); //save HTML If you need(aHTML: array).
            $('.click2edit').destroy();
        };
    </script>
<?php } unset($pages) ?>
<?php //--------------------------------------------------------------------------------- ?>









</body>

</html>
<?php if(isset($database)) { $database->close_connection(); } ?>
