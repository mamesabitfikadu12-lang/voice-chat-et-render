<?php
header("Content-Type: application/json");

require_once 'classes/Api.php';
require_once 'lang/lang.php';

$langcode = isset($_REQUEST['lang']) ? $_REQUEST['lang'] : 'en';
if (isset($lang[$langcode])) {
    $lang = $lang[$langcode];
}
else {
    $langcode = 'en';
    $lang = $lang[$langcode];
}

$gameCfg = json_decode(file_get_contents('config/config.json'), true);
$api = new Api();

if (!$api->isUser()) {
    echo json_encode(['language' => $lang, 'msg' => $lang['please_login']]);
    exit;
}

if (!$gameCfg['activ']) {
    echo json_encode(['language' => $lang, 'msg' => $lang['game_offline']]);
    exit;
}

$action = isset($_REQUEST['action']) ? $_REQUEST['action'] : '';

$res = [];

if ($action === 'dailywheel_loadconfig') {
    $checkMulti = $api->checkMulti();
    $res = [
        'language' => $lang,
        'wins' => $gameCfg['wins'],
        'multis' => $gameCfg['multis'],
        'multi' => $checkMulti
    ];
    if ($checkMulti !== false) {
        $res['success'] = true;
    }
    else {
        $res['msg'] = $lang['error_allready_played'];
    }
}
elseif ($action === 'dailywheel_play') {
    $day = $api->checkMulti();
    if ($day !== false) {
        if ($day <= 7) {
            $chances = $gameCfg['chances'];
            $pot = [];
            foreach ($chances as $i => $chance) {
                $pot = array_merge($pot, array_fill(0, $chance, $i));
            }
            shuffle($pot);
            $game = $api->setPlay($gameCfg['wins'][$pot[0]], $gameCfg['multis'][$day], $pot[0]);
            if ($game['state']) {
                $res = [
                    'success' => true, 
                    'game' => [
                        'gid' => $game['gid'],
                        'multi' => $gameCfg['multis'][$day],
                        'wheel' => $pot[0],
                        'total' => number_format($gameCfg['multis'][$day] * $gameCfg['wins'][$pot[0]], 2, ",",""),
                        'win' => number_format($gameCfg['wins'][$pot[0]], 2, ",","")
                    ]
                ];
            }
            else {                
                $res = ['msg' => $lang['error_save_data']];
            }
        }
    }
    else {
        $res = ['msg' => $lang['error_allready_played']];
    }
}
elseif ($action === 'dailywheel_collect') {
    $game = $api->checkGame($_POST['gid']);
    if ($game) {
        $res = [
            'success' => true,
            'msg' => $lang['dailywheel_get_bonus']
        ];
    }
    else {
        $res['msg'] = $lang['error_allready_played'];
    }
}
else {
    $res['msg'] = $lang['invalid_action'];
}

echo json_encode($res);