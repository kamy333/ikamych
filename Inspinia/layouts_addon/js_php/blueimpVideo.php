<script src="js/plugins/blueimp/blueimp-helper.js"></script>
<script src="js/plugins/blueimp/blueimp-gallery.js"></script>
<script src="js/plugins/blueimp/blueimp-gallery-fullscreen.js"></script>
<script src="js/plugins/blueimp/blueimp-gallery-indicator.js"></script>
<script src="js/plugins/blueimp/jquery.blueimp-gallery.js"></script>

<?php if ($active_menu_clean === 'index_gallery'): ?>
<script src="js/plugins/blueimp/blueimp-gallery-video.js"></script>
<script src="js/plugins/blueimp/blueimp-gallery-vimeo.js"></script>
<script>
    $(function () {
        'use strict';

        if (!document.getElementById('blueimp-video-carousel')) return;

        blueimp.Gallery([
            {
                title: 'Desiree towards Chupah',
                type: 'text/html',
                vimeo: '162192645',
                poster: '<?php echo SITE_URL; ?>/Inspinia/img/DesireeVideo/DesireeStairs.jpg'
            },
            {
                title: 'Caroline Feredoun dancing',
                type: 'text/html',
                vimeo: '162191272',
                poster: '<?php echo SITE_URL; ?>/Inspinia/img/DesireeVideo/CaroDancing.jpg'
            },
            {
                title: 'Children gathering',
                type: 'text/html',
                vimeo: '162191966',
                poster: '<?php echo SITE_URL; ?>/Inspinia/img/DesireeVideo/Children.jpg'
            },
            {
                title: 'Setareh Daughter dancing',
                type: 'text/html',
                vimeo: '162192412',
                poster: '<?php echo SITE_URL; ?>/Inspinia/img/DesireeVideo/SetarehDaughterDancing.jpg'
            }
        ], {
            container: '#blueimp-video-carousel',
            carousel: true
        });
    });
</script>
<?php endif; ?>
