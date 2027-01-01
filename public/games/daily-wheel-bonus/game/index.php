<?php
$lang = isset($_GET['lang']) ? $_GET['lang'] : 'en';
?>
<!DOCTYPE html>
<html lang="<?=$lang;?>">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>DailyWheel</title>
        <style>
            .dailyWheel_container{
                z-index: 999999;
                display: block;
                position: fixed;
                bottom: 0px;
                right: 0px;  
                width:600px;
                height:530px;
            }        
        </style>
    </head>
    <body>
        <script>
            const langcode = '<?=$lang;?>';
        </script>
        <div id="dailyWheel_container" class=""></div>
        <script src="js/phaser.min.js"></script>
        <script src="js/game.js"></script>
    </body>
</html>