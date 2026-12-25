console.log("%c Copyright 2023 by All-Scripts ", "color:white; background:red",  "https://www.all-scripts.de");

let game;
let app;

document.addEventListener('DOMContentLoaded', () => {
    runGame();
}); 

function sizeHandler() {
    document.getElementById('dailyWheel_container').style.height = window.innerHeight;
}

window.addEventListener('resize', function() {
    sizeHandler();
});

function runGame () {    
    const gameConfig = {
        type: Phaser.WEBGL,
        roundPixels: true,        
        scale: {
            mode: Phaser.Scale.FIT,
            parent: 'dailyWheel_container',
            width: 2050,
            height: 1750
        },
        transparent: true,
        scene: [initgame, maingame],
    };
    game = new Phaser.Game(gameConfig);
    sizeHandler();
}

initgame = new Phaser.Scene('initgame');
maingame = new Phaser.Scene('maingame');

initgame.preload = function () {
    app = this;
    app.options = {
        use_cache: false,
        canSpin: false,
        canCollect: false,
        arrow_steps: [
            220
        ],
        slices: 16,
        rotationTime: 3500,
        wheelRounds: {
            min: 3,
            max: 5
        }   
    };
    app.config = {};
    app.appdata = {};
    app.labels = {};
    app.fields = {};
    app.multi_frame = [];
    app.audio = {};
    app.buttons = {};
    app.language = [];
    app.gamedata = {};
    app.load.setPath('assets');
    app.load.image('btn_collect_normal', 'images/btn_collect_normal.webp');
    app.load.image('btn_collect_deactiv', 'images/btn_collect_deactiv.webp');
    app.load.image('frame', 'images/frame.webp');
    app.load.image('multibar', 'images/multibar.webp');
    app.load.image('multibar_arrow', 'images/multibar_selector.webp');
    app.load.image('multibar_days', 'images/multibar_days.webp');
    app.load.image('reel', 'images/reel.webp');
    app.load.image('resultbar', 'images/resultbar.webp');        
    app.load.image('btn_spin_normal', 'images/spin_button_normal.webp');
    app.load.image('btn_spin_deactiv', 'images/spin_button_deactiv.webp');
    app.load.audio('audio_music', ['audio/music.ogg', 'audio/music.mp3']);
    app.load.audio('collect', ['audio/collect.ogg', 'audio/collect.mp3']);
    app.load.audio('wheel', ['audio/wheel.ogg', 'audio/wheel.mp3']);
    app.load.audio('win', ['audio/win.ogg', 'audio/win.mp3']);
}

initgame.create = function () {
    fetchJSON('remote.php', {action: 'dailywheel_loadconfig', lang: langcode}, (json) => {        
        app.config.wins = json.wins ? json.wins : [];
        app.config.multis = json.multis ? json.multis : [];
        app.multi = json.multi ? json.multi : 0;
        app.language = json.language;
        app.scene.launch('maingame');         
        if (json.success) {
            app.options.canSpin = true;
        }
        else {
            app.error = json.msg;
        }
    });
}

maingame.create = function (){
    app.multibarContainer = app.add.container(0, 77);
    let multibar = app.add.sprite(43, 77, 'multibar').setOrigin(0);
    app.multibarContainer.add(multibar);
    let multibarlabel = app.add.text(210, 130, app.language.label_multi, {
        font: "bold 60px Arial",
        color: "#fde605"
    }).setOrigin(0.5, 0);
    app.multibarContainer.add(multibarlabel);
    app.multibarDaysContainer = app.add.container(115, 240);
    let multibar_days;
    let day;
    let daylabel;
    let multilabel;
    for (let i = 0; i < 7; i++) {
        if (i > 0) {
            app.options.arrow_steps.push(app.options.arrow_steps[0] + (i * 197));
        }
        multibar_days = app.add.container(0, 0 + (i * 197));
        day = app.add.sprite(0, 0, 'multibar_days').setOrigin(0);            
        multibar_days.add(day);
        daylabel = app.add.text(93, 30, app.language.label_day + ' ' + (i + 1), {
            font: "bold 36px Arial",
            color: "white"
        }).setOrigin(0.5, 0);
        daylabel.setShadow(5, 5, "#72007f", 2, true, true);
        multibar_days.add(daylabel);  
        multilabel = app.add.text(93, 95, 'X' + app.config.multis[i], {
            font: "bold 60px Arial",
            color: "white"
        }).setOrigin(0.5, 0);
        multilabel.setShadow(5, 5, "#72007f", 2, true, true);
        multibar_days.add(multilabel);              
        app.multibarDaysContainer.add(multibar_days);
    }
    app.multibarContainer.add(app.multibarDaysContainer);
    app.buttons.multibar_arrow = app.add.sprite(3, 220, 'multibar_arrow').setOrigin(0);
    app.multibarContainer.add(app.buttons.multibar_arrow);
    app.WheelContainer = app.add.container(1202, 942);
    app.reel = app.add.sprite(0, 0, 'reel');    
    app.WheelContainer.add(app.reel);
    let WheelLabelfontOptions = {
        font: "bold 78px Arial",
        color: "#ffffff"
    }
    app.WheelLabelContainer = app.add.container(0, 0);
    for (let i = 0; i < app.options.slices; i++) {
        app.labels.wheel = app.add.text(Math.cos(i / app.options.slices * Math.PI * 2) * 335, Math.sin(i / app.options.slices * Math.PI * 2) * 335, NumberFormat(app.config.wins[app.options.slices - 1 - i],0,",",""), WheelLabelfontOptions).setOrigin(0, 0.5);
        app.labels.wheel.angle = i * (360 / app.options.slices);
        app.labels.wheel.setShadow(2, 2, "#000000", 7, true, true);
        app.WheelLabelContainer.add(app.labels.wheel);
    }
    app.WheelContainer.add(app.WheelLabelContainer);
    app.frame = app.add.sprite(500, 67, 'frame').setOrigin(0);
    app.buttons.spin = app.add.sprite(1000, 741, 'btn_spin_normal').setOrigin(0);
    app.buttons.spin.setInteractive({pixelPerfect: true, pixelPerfectOver: true, useHandCursor: true});
    app.buttons.spin.on("pointerdown", initPlay, app);
    app.errorContainer = app.add.container(700, 1560);
    let errorbar = app.add.rectangle(0, 0, 900, 100, 0xff0000).setOrigin(0);
    app.errorContainer.add(errorbar);
    app.successContainer = app.add.container(700, 1560);
    let successbar = app.add.rectangle(0, 0, 900, 100, 0x37cb1f).setOrigin(0);
    app.successContainer.add(successbar);
    app.resultContainer = app.add.container(500, 1500);
    let resultbar = app.add.sprite(0, 0, 'resultbar').setOrigin(0);
    app.resultContainer.add(resultbar);
    app.buttons.collect = app.add.sprite(1010, 20, 'btn_collect_deactiv').setOrigin(0);
    app.buttons.collect.setInteractive({pixelPerfect: true, pixelPerfectOver: true, useHandCursor: true});
    app.buttons.collect.on("pointerdown", collectWin, app);
    app.resultContainer.add(app.buttons.collect);
    let LabelfontOptions = {
        font: "bold 44px Arial",
        color: "#fde605"
    }
    app.labels.result_winlabel = app.add.text(200, 72, app.language.label_win, LabelfontOptions).setOrigin(0.5, 0);
    app.labels.result_winlabel.setShadow(5, 5, "#72007f", 2, true, true);
    app.resultContainer.add(app.labels.result_winlabel);
    app.labels.result_multilabel = app.add.text(532, 72, app.language.label_multiplier, LabelfontOptions).setOrigin(0.5, 0);
    app.labels.result_multilabel.setShadow(5, 5, "#72007f", 2, true, true);
    app.resultContainer.add(app.labels.result_multilabel);
    app.labels.result_totallabel = app.add.text(860, 72, app.language.label_total, LabelfontOptions).setOrigin(0.5, 0);
    app.labels.result_totallabel.setShadow(5, 5, "#72007f", 2, true, true);
    app.resultContainer.add(app.labels.result_totallabel);
    let FieldfontOptions = {
        font: "bold 40px Arial",
        color: "white"
    }
    app.fields.error = app.add.text(450, 20, ' ', FieldfontOptions).setOrigin(0.5, 0);
    app.fields.error.setShadow(5, 5, "#000000", 2, true, true);
    app.errorContainer.add(app.fields.error);
    app.fields.success = app.add.text(450, 20, ' ', FieldfontOptions).setOrigin(0.5, 0);
    app.fields.success.setShadow(5, 5, "#000000", 2, true, true);
    app.successContainer.add(app.fields.success);
    app.fields.result_win = app.add.text(200, 150, '', FieldfontOptions).setOrigin(0.5, 0);
    app.fields.result_win.setShadow(5, 5, "#000000", 2, true, true);
    app.resultContainer.add(app.fields.result_win);
    app.fields.result_multi = app.add.text(532, 150, '', FieldfontOptions).setOrigin(0.5, 0);
    app.fields.result_multi.setShadow(5, 5, "#000000", 2, true, true);
    app.resultContainer.add(app.fields.result_multi);
    app.fields.result_total = app.add.text(860, 150, '', FieldfontOptions).setOrigin(0.5, 0);
    app.fields.result_total.setShadow(5, 5, "#000000", 2, true, true);
    app.resultContainer.add(app.fields.result_total);
    app.buttons.multibar_arrow.y = app.options.arrow_steps[app.multi];
    app.audio.music = app.sound.add('audio_music', { loop: true });
    app.audio.collect = app.sound.add('collect');
    app.audio.wheel = app.sound.add('wheel');
    app.audio.win = app.sound.add('win');
    app.audio.music.play();
    if (app.error) {
        MessageShow('error', app.error);        
    }
}
      
function initPlay() {
    if (app.options.canSpin === true) {
        fetchJSON('remote.php', {action: 'dailywheel_play', lang: langcode}, (json) => {                        
            app.gamedata = json.game;
            app.options.canSpin = false;
            app.buttons.spin.setTexture('btn_spin_deactiv');
            if (json.success) {
                spinReel();        
            }
            else {
                MessageShow('error', json.msg);
            }
        }); 
    }
}

function spinReel() {
    app.audio.wheel.play();
    app.tweens.add({
        targets: [app.WheelContainer],
        angle: 360 * Phaser.Math.Between(app.options.wheelRounds.min, app.options.wheelRounds.max) + app.gamedata.wheel * (360 / app.options.slices) -  (3 * (360 / app.options.slices)),
        duration: app.options.rotationTime,
        ease: 'Cubic.easeOut',
        onComplete: function(tween) {
            app.audio.win.play();
            app.fields.result_win.text = app.gamedata.win;
            app.fields.result_multi.text = app.gamedata.multi;
            app.fields.result_total.text = app.gamedata.total;
            app.options.canSpin = false;
            app.options.canCollect = true;
            app.buttons.spin.setTexture('btn_spin_deactiv');
            app.buttons.collect.setTexture('btn_collect_normal');
        }
    });
}  

function MessageShow(type, msg) {
    if (type == 'success') {
        app.fields.success.text = msg;
        app.tweens.add({
            targets: [app.successContainer],
            y: 1460,
            ease: 'Bounce.easeOut'
        });
    }
    else {
        app.options.canSpin = false;    
        app.fields.error.text = msg;
        app.tweens.add({
            targets: [app.errorContainer],
            y: 1460,
            ease: 'Bounce.easeOut'
        });
    }
}

function collectWin() {
    if (app.options.canCollect === true) {
        app.audio.collect.play();
        fetchJSON('remote.php', {action: 'dailywheel_collect', lang: langcode, gid: app.gamedata.gid}, (json) => {
            if (json.success) {
                app.fields.result_win.text = '';
                app.fields.result_multi.text = '';
                app.fields.result_total.text = '';
                if (json.playaviable === true) {
                    app.options.canSpin = true;
                    app.options.canCollect = false;
                    app.buttons.spin.setTexture('btn_spin_normal');
                    app.buttons.collect.setTexture('btn_collect_deactiv');
                }
                else {
                    MessageShow('success', json.msg);
                }
            }
            else {
                MessageShow('error', json.msg);
            }            
        });
    }
}

const fetchJSON = (path, postdata = null, callfunc, sendvar = null) => {
    fetch(path, {
        method: 'POST', 
        body: new URLSearchParams(xhrPreparData(postdata)), 
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        }
    })
    .then(response => response.json())
    .then(response => {
        if (sendvar === null) {
            callfunc(response);
        }
        else {
            callfunc(response, sendvar);
        }
    }).catch(console.error);
};

const xhrPreparData = (element,key,list) => {
    list = list || [];
    if (typeof(element) == 'object') {
        for (let idx in element) {
            xhrPreparData(element[idx], key ? key + '[' + idx + ']' : idx, list);
        }
    } 
    else {
        list.push(key + '=' + encodeURIComponent(element));
    }
    return list.join('&');
};

const NumberFormat = (number, decimals, decPoint = ',', thousandsSep = '.') => {
    number = (number + '').replace(/[^0-9+\-Ee.]/g, '')
    let n = !isFinite(+number) ? 0 : +number
    let prec = !isFinite(+decimals) ? 0 : Math.abs(decimals)
    let sep = (typeof thousandsSep === 'undefined') ? ',' : thousandsSep
    let dec = (typeof decPoint === 'undefined') ? '.' : decPoint
    let s = ''
    let toFixedFix = (n, prec) => {
        let k = Math.pow(10, prec)
        return '' + (Math.round(n * k) / k).toFixed(prec)
    }
    s = (prec ? toFixedFix(n, prec) : '' + Math.round(n)).split('.')
    if (s[0].length > 3) {
        s[0] = s[0].replace(/\B(?=(?:\d{3})+(?!\d))/g, sep)
    }
    if ((s[1] || '').length < prec) {
        s[1] = s[1] || ''
        s[1] += new Array(prec - s[1].length + 1).join('0')
    }
    return s.join(dec)
};