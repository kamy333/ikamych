<?php require_once dirname(__DIR__, 2) . '/includes/ui_language.php'; ?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <link rel="stylesheet" href="/public/css/ui-language.css">
    <meta charset="UTF-8">
    <title>Homenagem ao Meu Pai</title>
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
            box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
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

    <?php $lang = 'pt' ?>
    <?php require 'functions/functions_1.php' ?>
    <?php include 'assets/layout/menu.php'; ?>
    <?php echo $h1 . $h2 . $h3 . $h4; ?>

    <div>
<!--        <h1>Homenagem ao Meu Pai</h1>-->
        <p>Hoje, falo com o coração pesado, mas cheio de amor e gratidão por um homem excepcional: meu pai.</p>
        <p>Para mim, ele era mais do que apenas um pai. Ele trazia alegria, sempre pronto para fazer rir e tornar cada
            momento agradável. Seu otimismo e bom humor eram uma parte essencial de quem ele era, e é assim que quero me
            lembrar dele.</p>
        <p>Quando eu era criança, eu o admirava muito. Lembro dele ao volante de sua Mercedes verde, o carro mais bonito
            aos
            meus olhos, e ele era o rei dela. Ele era meu modelo, minha rocha, meu herói.</p>
        <p>Ele tinha um carisma natural e sabia tornar cada encontro especial, seja com os amigos dele ou com os meus,
            através de suas histórias e humor.</p>
        <p>Mesmo que a vida às vezes nos separasse pela distância, nossos corações permaneceram próximos. Nos últimos
            anos,
            falamos com mais frequência e cada ligação estava cheia de amor, especialmente quando ele me cumprimentava
            com
            ternura: “Meu filho, meu filho, como está meu filho!” Essas palavras ficarão gravadas em mim.</p>
        <p>Nunca esquecerei o ano passado em Paris com ele, um momento precioso em que aprendi a conhecê-lo melhor e a
            apreciar sua presença. Sou também muito grato a ele por vir a Genebra ano após ano para nos reunir, mesmo
            quando
            ele estava debilitado, e por fazer esse esforço apesar das dificuldades.</p>
        <p>Hoje, mesmo que sua ausência seja dolorosa, guardarei em mim tudo o que ele me transmitiu. Seu amor, seus
            valores
            e suas lições de vida me acompanharão todos os dias. Papai, onde quer que você esteja, você sempre
            permanecerá
            em meu coração. Descanse em paz.</p>
        <p>Também agradeço a Weslley, Geovani, meus anjos da guarda, e a Pablo, que possibilitaram que eu estivesse aqui
            em
            Paris para te celebrar com todo o amor que você merece.</p>
        <p>Finalmente, quero expressar minha gratidão à Germaine, que desempenhou um papel importante em sua vida. Ela
            te
            mimou, apoiou e te amou com força. Ela cuidou de você como um anjo, até o último instante. Por tudo isso,
            serei
            eternamente grato a ela. Germaine, sou testemunha do imenso amor que papai tinha por vocês e da alegria que
            ele
            sentia em compartilhar sua vida com vocês. Agradeço por tudo o que fizeram por ele e por nós.</p>
        <p>Hoje, estou aqui com o coração cheio de memórias e gratidão. Meu pai, você sempre será meu modelo e minha
            fonte
            de inspiração. Sua memória viverá através de cada sorriso e de cada momento de felicidade compartilhado.
            Shalom,
            Papai.</p>

        <div class="signature">
            <p>— Uma homenagem sincera</p>
            <p>— Kamran</p>

        </div>
    </div>
</div>
<?php include 'assets/js/js.php'; ?>


</body>
</html>
