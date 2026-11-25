<?php require_once dirname(__DIR__, 2) . '/includes/ui_language.php'; ?>
<!DOCTYPE html>
<html lang="fr">
<head>
    <link rel="stylesheet" href="/public/css/ui-language.css">
    <meta charset="UTF-8">
    <title>Hommage Michael</title>
    <style>
        body {
            background-color: #f4f4f9;
            font-family: "Georgia", serif;
            margin: 40px;
            line-height: 1.6;
            color: #333;
        }
        .container {
            max-width: 800px;
            margin: auto;
            background: #fff;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 0 10px rgba(0,0,0,0.1);
        }
        h1, h2, h3, h4 {
            text-align: center;
            color: #555;
        }
        p {
            text-indent: 2em;
            margin: 20px 0;
        }
        .signature {
            text-align: right;
            margin-top: 40px;
            font-style: italic;
        }


    </style>

    <?php include 'assets/css/css.php'; ?>

</head>
<body>
<div class="container">

    <?php $lang = 'en' ?>
    <?php require 'functions/functions_1.php' ?>
    <?php include 'assets/layout/menu.php'; ?>
    <h1>Tribute to my Grand Father Pop Said </h1>
    <?php echo  $h2 . $h3 . $h4; ?>


    <div>
<!--        <p>-->
<!--            Papa Said in a few words is strong, fun, energetic, funny, enthusiastic, warm, optimistic, and full of life.-->
<!--            Every moment I spent with Papa Said was always filled with laughter. He always had a new joke up his sleeve. He always had such a positive view on life, and lived every moment to the fullest. He never complained about anything and was always extremely thankful. We went on countless walks in the city together whether it was Paris, LA, Geneva, you name it. We went on hikes in the forest in Brid le Bain. We always explored the best restaurants/ cafes, went to public swimming pools in Geneva, and even played basketball in my backyard in LA together. Every memory I have with Papa Said, I remember always laughing and joking around. He always had a smile on his face and it electrified and radiated  across the room with whoever he was with. Papa Said was way more than a grandpa for me. He was like a best friend that every time i visited Paris, I only wanted to spend time with him. It was never a dull moment, we always had something to talk about it (whether it be business, life, health/fitness, marriage, the world, anything you can think of. He was always very young at heart. I will always cherish our beautiful memories together and his soul will live on forever. I love you and miss you my PopSaid.-->
<!---->
<!--    </p>-->
        <p>Papa Said, in a few words, is strong, fun, energetic, funny, enthusiastic, warm, optimistic, and full of life.</p>
        <p>Every moment I spent with Papa Said was always filled with laughter. He always had a new joke up his sleeve. He always had such a positive view on life and lived every moment to the fullest. He never complained about anything and was always extremely thankful.</p>
        <p>We went on countless walks in the city together, whether it was Paris, LA, Geneva, you name it. We went on hikes in the forest in Brid le Bain. We always explored the best restaurants and cafés, went to public swimming pools in Geneva, and even played basketball in my backyard in LA together.</p>
        <p>Every memory I have with Papa Said, I remember always laughing and joking around. He always had a smile on his face, and it electrified and radiated across the room with whoever he was with.</p>
        <p>Papa Said was way more than a grandpa for me. He was like a best friend. Every time I visited Paris, I only wanted to spend time with him. It was never a dull moment; we always had something to talk about, whether it be business, life, health/fitness, marriage, the world, or anything you can think of.</p>
        <p>He was always very young at heart.</p>
        <p>I will always cherish our beautiful memories together, and his soul will live on forever.</p>
        <p>I love you and miss you, my PopSaid.</p>


    <div class="signature">
        <p>— Michael</p>
    </div>
</div>
</div>

<?php include 'assets/js/js.php'; ?>
</body>
</html>

