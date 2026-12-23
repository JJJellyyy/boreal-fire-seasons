// ---------- Boreal Fire Seasons: wording for touch screens, the phone layout and saved games ----------
// The texts in the code and in js/lang/<code>.js describe a mouse and keyboard. On a phone or tablet this file swaps
// only the parts that name keys, hovering or right-clicking. Load it after the languages and before applyLang().
// full: whole texts, by their English original. part: [old, new] pieces replaced inside longer texts.
const TOUCH = matchMedia('(pointer: coarse)').matches;
const TOUCH_KEYS = ['End turn (E)', 'Winter review (E)', 'Start fire season (E)', 'Rotate (R)', 'Cancel (Esc)', 'Confirm (Enter)', 'Fuel map (V): low → high'];   // the "(key)" is dropped
const TOUCH_FULL = {   // order: English, then the languages in TOUCH_L
  'Prototype. Move with WASD or the arrow keys, scroll to zoom.': ['Drag to move the map, pinch to zoom.', 'Ziehe, um die Karte zu bewegen, und zoome mit zwei Fingern.', 'Arrastra para mover el mapa y pellizca para hacer zoom.', 'Faites glisser pour déplacer la carte, pincez pour zoomer.', 'Trascina per spostare la mappa, pizzica per lo zoom.', 'Dra for å flytte kartet, knip for å zoome.', 'Dra för att flytta kartan, nyp för att zooma.', 'Перетаскивайте карту пальцем, масштаб — двумя пальцами.', '拖动可移动地图，双指缩放。'],
  'press V on the map for the fuel map': ['tap ▦ on the map for the fuel map', 'tippe auf der Karte auf ▦ für die Brennstoffkarte', 'toca ▦ en el mapa para ver el mapa de combustible', 'touchez ▦ sur la carte pour la carte du combustible', 'tocca ▦ sulla mappa per la mappa del combustibile', 'trykk ▦ på kartet for brenselkartet', 'tryck ▦ på kartan för bränslekartan', 'нажмите ▦ на карте, чтобы увидеть карту горючего', '在地图上点按 ▦ 查看可燃物地图'],
  'Right-click any tile for details.': ['Press and hold any tile for details.', 'Halte ein beliebiges Feld gedrückt für Details.', 'Mantén pulsada cualquier casilla para ver detalles.', 'Appuyez longuement sur une case pour les détails.', 'Tieni premuta una casella per i dettagli.', 'Hold inne på en rute for detaljer.', 'Håll in valfri ruta för detaljer.', 'Удерживайте любую клетку, чтобы увидеть подробности.', '长按任意格子查看详情。'],
  'Right-click for details.': ['Press and hold for details.', 'Gedrückt halten für Details.', 'Mantén pulsado para más detalles.', 'Appuyez longuement pour plus de détails.', 'Tieni premuto per i dettagli.', 'Hold inne for detaljer.', 'Håll in för detaljer.', 'Удерживайте, чтобы увидеть подробности.', '长按查看详情。'],
  'Hover or tap to read more': ['Tap to read more', 'Zum Weiterlesen tippen', 'Toca para leer más', 'Touche pour en lire plus', 'Tocca per leggere di più', 'Trykk for å lese mer', 'Tryck för att läsa mer', 'Коснитесь, чтобы прочитать больше', '点按以查看更多'],
  'Hover a tile to see what grows there.': ['Tap a tile to see what grows there.', 'Tippe auf ein Feld, um zu sehen, was dort wächst.', 'Toca una casilla para ver qué crece allí.', 'Touchez une case pour voir ce qui y pousse.', 'Tocca una casella per vedere cosa ci cresce.', 'Trykk på en rute for å se hva som vokser der.', 'Tryck på en ruta för att se vad som växer där.', 'Нажмите на клетку, чтобы увидеть, что на ней растёт.', '点按格子，查看那里长着什么。'],
  'hover to play': ['tap to play', 'zum Abspielen tippen', 'toca para reproducir', 'touchez pour lancer', 'tocca per riprodurre', 'trykk for å spille', 'tryck för att spela', 'нажмите, чтобы проиграть', '点按播放'],
  'F: fast-forward · Space or click: skip all': ['Tap: skip all', 'Tippen: alles überspringen', 'Toca: saltar todo', 'Toucher : tout passer', 'Tocca: salta tutto', 'Trykk: hopp over alt', 'Tryck: hoppa över allt', 'Нажмите: пропустить всё', '点按：全部跳过'],
  'Press <b>End turn</b> (or the E key).': ['Tap <b>End turn</b>.', 'Tippe auf <b>Zug beenden</b>.', 'Toca <b>Terminar turno</b>.', 'Touchez <b>Fin du tour</b>.', 'Tocca <b>Fine turno</b>.', 'Trykk <b>Avslutt runden</b>.', 'Tryck på <b>Avsluta tur</b>.', 'Нажмите <b>Завершить ход</b>.', '点按<b>结束回合</b>。'],
  'Hover any tile to see it in the <b>Inspector</b>: forest type, how much fuel it holds, and how long since it last burned. The link there opens a short explainer about that forest type.': ['<b>Tap any tile</b> to see what is there: forest type, how much fuel it holds, and how long since it last burned. The link opens a short explainer about that forest type.', '<b>Tippe auf ein Feld</b>, um zu sehen, was dort ist: Waldtyp, wie viel Brennstoff es hat und wie lange es nicht gebrannt hat. Der Link öffnet eine kurze Erklärung zu diesem Waldtyp.', '<b>Toca una casilla</b> para ver qué hay: tipo de bosque, cuánto combustible tiene y cuánto hace que no arde. El enlace abre una breve explicación sobre ese tipo de bosque.', '<b>Touchez une case</b> pour voir ce qui s\'y trouve : type de forêt, quantité de combustible et temps écoulé depuis le dernier feu. Le lien ouvre une courte explication sur ce type de forêt.', '<b>Tocca una casella</b> per vedere cosa c\'è: tipo di bosco, quanto combustibile contiene e da quanto non brucia. Il link apre una breve spiegazione su quel tipo di bosco.', '<b>Trykk på en rute</b> for å se hva som er der: skogtype, hvor mye brensel den har og hvor lenge siden den brant. Lenken åpner en kort forklaring om skogtypen.', '<b>Tryck på en ruta</b> för att se vad som finns där: skogstyp, hur mycket bränsle den har och hur länge sedan den brann. Länken öppnar en kort förklaring om skogstypen.', '<b>Нажмите на любую клетку</b>, чтобы увидеть, что на ней: тип леса, сколько в нём горючего и сколько времени прошло с последнего пожара. Ссылка открывает короткое объяснение об этом типе леса.', '<b>点按任意格子</b>查看那里的情况：森林类型、可燃物有多少、距上次过火多久。链接会打开关于该森林类型的简短讲解。']
};
TOUCH_FULL['Fast-forward on · Space: skip all'] = TOUCH_FULL['F: fast-forward · Space or click: skip all'];
const TOUCH_L = ['en', 'de', 'es', 'fr', 'it', 'nb', 'sv', 'ru', 'zh'];
const TOUCH_PART = {
  en: [
    ['Move around with <b>WASD</b> or the <b>arrow keys</b> (or drag), and scroll to zoom.', '<b>Drag</b> to move the map and <b>pinch</b> to zoom.'],
    ['(click it, or press its number key)', '(tap it)'], ['Click a tile right beside', 'Tap a tile right beside'],
    ['Press <b>Confirm</b> or Enter. (Clicking the same tile again also confirms.)', 'Tap <b>Confirm</b>. (Tapping the same tile again also confirms.)'],
    ['Press <b>V</b> (or the ▦ button) to see the fuel load on the whole map; press V again to switch back.', 'Tap the <b>▦</b> button to see the fuel load on the whole map; tap it again to switch back.'],
    ['Hover an old, dense spruce or pine stand: the coloured area shows every tile that will burn. Click it, then confirm.', 'Tap an old, dense spruce or pine stand: the coloured area shows every tile that will burn. Then confirm.'],
    ['Keep ending turns (E)', 'Keep ending turns'],
    ['Click a card, then', 'Tap a card, then'], ['Confirm with Enter, the Confirm button, or by clicking the tile again. Move around with WASD or the arrow keys, drag to pan, and scroll to zoom.', 'Confirm with the Confirm button or by tapping the tile again. Drag to move the map and pinch to zoom.'],
    ['Pick a card and hover a fire', 'Pick a card and tap a fire'], ['Click a number at the top', 'Tap a number at the top'], ['Click one to see', 'Tap one to see']],
  de: [
    ['Bewege dich mit <b>WASD</b> oder den <b>Pfeiltasten</b> (oder durch Ziehen) und zoome mit dem Mausrad.', '<b>Ziehe</b>, um die Karte zu bewegen, und zoome mit <b>zwei Fingern</b>.'],
    ['(anklicken oder ihre Zahl drücken)', '(tippe sie an)'], ['Klicke ein Feld direkt neben dem brennenden.', 'Tippe auf ein Feld direkt neben dem brennenden.'],
    ['Drücke <b>Bestätigen</b> oder Enter. (Ein zweiter Klick auf dasselbe Feld bestätigt auch.)', 'Tippe auf <b>Bestätigen</b>. (Noch einmal auf dasselbe Feld tippen bestätigt auch.)'],
    ['Drücke <b>V</b> (oder die ▦-Taste), um die Brennstoffmenge auf der ganzen Karte zu sehen; drücke V erneut, um zurückzuschalten.', 'Tippe auf <b>▦</b>, um die Brennstoffmenge auf der ganzen Karte zu sehen; tippe erneut, um zurückzuschalten.'],
    ['Fahre über einen alten, dichten Fichten- oder Kiefernbestand: Der farbige Bereich zeigt alle Felder, die brennen werden. Klicke darauf und bestätige.', 'Tippe auf einen alten, dichten Fichten- oder Kiefernbestand: Der farbige Bereich zeigt alle Felder, die brennen werden. Dann bestätige.'],
    ['Beende weiter Züge (E)', 'Beende weiter Züge'],
    ['Klicke eine Karte an, dann ein', 'Tippe auf eine Karte, dann auf ein'], ['Bestätige mit Enter, der Schaltfläche Bestätigen oder einem zweiten Klick auf das Feld. Bewege dich mit WASD oder den Pfeiltasten, ziehe zum Verschieben und zoome mit dem Mausrad.', 'Bestätige mit der Schaltfläche Bestätigen oder tippe noch einmal auf das Feld. Ziehe, um die Karte zu bewegen, und zoome mit zwei Fingern.'],
    ['zeige auf ein Feuer', 'tippe auf ein Feuer'], ['Klicke auf eine Zahl', 'Tippe auf eine Zahl']],
  es: [
    ['Muévete con <b>WASD</b> o las <b>flechas</b> (o arrastrando) y usa la rueda para hacer zoom.', '<b>Arrastra</b> para mover el mapa y <b>pellizca</b> para hacer zoom.'],
    ['(haz clic o pulsa su número)', '(tócala)'], ['Haz clic en una casilla justo', 'Toca una casilla justo'],
    ['Pulsa <b>Confirmar</b> o Intro. (Hacer clic otra vez en la misma casilla también confirma.)', 'Toca <b>Confirmar</b>. (Tocar otra vez la misma casilla también confirma.)'],
    ['Pulsa <b>V</b> (o el botón ▦) para ver la carga de combustible en todo el mapa; pulsa V otra vez para volver.', 'Toca el botón <b>▦</b> para ver la carga de combustible en todo el mapa; tócalo otra vez para volver.'],
    ['Pasa el ratón por un rodal viejo y denso', 'Toca un rodal viejo y denso'], ['todas las casillas que arderán. Haz clic y confirma.', 'todas las casillas que arderán. Después, confirma.'],
    ['Sigue terminando turnos (E)', 'Sigue terminando turnos'],
    ['Haz clic en una carta y luego en una casilla resaltada', 'Toca una carta y luego una casilla resaltada'], ['Confirma con Intro, con el botón Confirmar o haciendo clic otra vez en la casilla. Muévete con WASD o las flechas, arrastra para desplazarte y usa la rueda para el zoom.', 'Confirma con el botón Confirmar o tocando otra vez la casilla. Arrastra para mover el mapa y pellizca para hacer zoom.'],
    ['pasa el ratón sobre un fuego', 'toca un fuego'], ['Haz clic en un número', 'Toca un número']],
  fr: [
    ['Déplacez-vous avec <b>WASD</b> ou les <b>flèches</b> (ou en faisant glisser) et zoomez avec la molette.', '<b>Faites glisser</b> pour déplacer la carte et <b>pincez</b> pour zoomer.'],
    ['(cliquez dessus ou appuyez sur son numéro)', '(touchez-la)'], ['Clique sur une case juste', 'Touchez une case juste'],
    ['Appuyez sur <b>Confirmer</b> ou Entrée. (Cliquer à nouveau sur la même case confirme aussi.)', 'Touchez <b>Confirmer</b>. (Toucher à nouveau la même case confirme aussi.)'],
    ['Appuyez sur <b>V</b> (ou le bouton ▦) pour voir la charge de combustible sur toute la carte ; appuyez à nouveau sur V pour revenir.', 'Touchez le bouton <b>▦</b> pour voir la charge de combustible sur toute la carte ; touchez-le à nouveau pour revenir.'],
    ['Survolez un vieux peuplement', 'Touchez un vieux peuplement'], ['les cases qui vont brûler. Cliquez dessus, puis confirmez.', 'les cases qui vont brûler. Puis confirmez.'],
    ['terminer les tours (E)', 'terminer les tours'],
    ['Cliquez sur une carte, puis sur une case en surbrillance', 'Touchez une carte, puis une case en surbrillance'], ['Confirmez avec Entrée, le bouton Confirmer ou en cliquant à nouveau sur la case. Déplacez-vous avec WASD ou les flèches, faites glisser pour vous déplacer et zoomez avec la molette.', 'Confirmez avec le bouton Confirmer ou en touchant à nouveau la case. Faites glisser pour déplacer la carte et pincez pour zoomer.'],
    ['survolez un feu', 'touchez un feu'], ['Cliquez sur un nombre', 'Touchez un nombre']],
  it: [
    ['Muoviti con <b>WASD</b> o le <b>frecce</b> (o trascinando) e usa la rotella per lo zoom.', '<b>Trascina</b> per spostare la mappa e <b>pizzica</b> per lo zoom.'],
    ['(cliccala o premi il suo numero)', '(toccala)'], ['Clicca una casella proprio', 'Tocca una casella proprio'],
    ['Premi <b>Conferma</b> o Invio. (Anche cliccare di nuovo la stessa casella conferma.)', 'Tocca <b>Conferma</b>. (Anche toccare di nuovo la stessa casella conferma.)'],
    ['Premi <b>V</b> (o il pulsante ▦) per vedere il carico di combustibile su tutta la mappa; premi di nuovo V per tornare indietro.', 'Tocca il pulsante <b>▦</b> per vedere il carico di combustibile su tutta la mappa; toccalo di nuovo per tornare indietro.'],
    ['Passa sopra un bosco vecchio', 'Tocca un bosco vecchio'], ['le caselle che bruceranno. Cliccalo e conferma.', 'le caselle che bruceranno. Poi conferma.'],
    ['finire i turni (E)', 'finire i turni'],
    ['Clicca una carta, poi', 'Tocca una carta, poi'], ['Conferma con Invio, con il pulsante Conferma o cliccando di nuovo la casella. Muoviti con WASD o le frecce, trascina per spostare la vista e usa la rotellina per lo zoom.', 'Conferma con il pulsante Conferma o toccando di nuovo la casella. Trascina per spostare la mappa e pizzica per lo zoom.'],
    ['passa su un incendio', 'tocca un incendio'], ['Clicca un numero', 'Tocca un numero']],
  nb: [
    ['Beveg deg med <b>WASD</b> eller <b>piltastene</b> (eller dra), og rull for å zoome.', '<b>Dra</b> for å flytte kartet, og <b>knip</b> for å zoome.'],
    ['(klikk på det, eller trykk tallet sitt)', '(trykk på det)'], ['Klikk på en rute rett', 'Trykk på en rute rett'],
    ['Trykk <b>Bekreft</b> eller Enter. (Å klikke på samme rute igjen bekrefter også.)', 'Trykk <b>Bekreft</b>. (Å trykke på samme rute igjen bekrefter også.)'],
    ['Trykk <b>V</b> (eller ▦-knappen) for å se brenselmengden på hele kartet; trykk V igjen for å bytte tilbake.', 'Trykk på <b>▦</b> for å se brenselmengden på hele kartet; trykk igjen for å bytte tilbake.'],
    ['Hold pekeren over et gammelt', 'Trykk på et gammelt'], ['hver rute som vil brenne. Klikk, og bekreft.', 'hver rute som vil brenne. Bekreft deretter.'],
    ['avslutte runder (E)', 'avslutte runder'],
    ['Klikk på et kort og så', 'Trykk på et kort og så'], ['Bekreft med Enter, Bekreft-knappen eller ved å klikke på ruten igjen. Beveg deg med WASD eller piltastene, dra for å panorere og rull for å zoome.', 'Bekreft med Bekreft-knappen eller ved å trykke på ruten igjen. Dra for å flytte kartet, og knip for å zoome.'],
    ['hold musepekeren over en brann', 'trykk på en brann'], ['Klikk på et tall', 'Trykk på et tall']],
  sv: [
    ['Rör dig med <b>WASD</b> eller <b>piltangenterna</b> (eller dra), och scrolla för att zooma.', '<b>Dra</b> för att flytta kartan och <b>nyp</b> för att zooma.'],
    ['(klicka på det, eller tryck på dess siffertangent)', '(tryck på det)'], ['Klicka på en ruta precis', 'Tryck på en ruta precis'],
    ['Tryck <b>Bekräfta</b> eller Enter. (Att klicka på samma ruta igen bekräftar också.)', 'Tryck på <b>Bekräfta</b>. (Att trycka på samma ruta igen bekräftar också.)'],
    ['Tryck <b>V</b> (eller ▦-knappen) för att se bränslemängden på hela kartan; tryck V igen för att byta tillbaka.', 'Tryck på <b>▦</b> för att se bränslemängden på hela kartan; tryck igen för att byta tillbaka.'],
    ['Håll pekaren över ett gammalt', 'Tryck på ett gammalt'], ['varje ruta som kommer att brinna. Klicka, och bekräfta sedan.', 'varje ruta som kommer att brinna. Bekräfta sedan.'],
    ['avsluta turer (E)', 'avsluta turer'],
    ['Klicka på ett kort och sedan', 'Tryck på ett kort och sedan'], ['Bekräfta med Enter, knappen Bekräfta eller genom att klicka på rutan igen. Rör dig med WASD eller piltangenterna, dra för att panorera och scrolla för att zooma.', 'Bekräfta med knappen Bekräfta eller genom att trycka på rutan igen. Dra för att flytta kartan och nyp för att zooma.'],
    ['håll muspekaren över en brand', 'tryck på en brand'], ['Klicka på en siffra', 'Tryck på en siffra']],
  ru: [
    ['Перемещайтесь клавишами <b>WASD</b> или <b>стрелками</b> (или перетаскиванием), колесо мыши — масштаб.', '<b>Перетаскивайте</b> карту пальцем, масштаб — <b>двумя пальцами</b>.'],
    ['(нажмите на неё или клавишу с её номером)', '(нажмите на неё)'],
    ['Нажмите <b>Подтвердить</b> или Enter. (Повторный щелчок по той же клетке тоже подтверждает.)', 'Нажмите <b>Подтвердить</b>. (Повторное нажатие на ту же клетку тоже подтверждает.)'],
    ['Нажмите <b>V</b> (или кнопку ▦), чтобы увидеть запас горючего на всей карте; нажмите V ещё раз, чтобы вернуться.', 'Нажмите <b>▦</b>, чтобы увидеть запас горючего на всей карте; нажмите ещё раз, чтобы вернуться.'],
    ['Наведите на старый густой', 'Нажмите на старый густой'], ['все клетки, которые сгорят. Нажмите, затем подтвердите.', 'все клетки, которые сгорят. Затем подтвердите.'],
    ['Завершайте ходы (E)', 'Завершайте ходы'],
    ['Подтвердите клавишей Enter, кнопкой «Подтвердить» или повторным щелчком по клетке. Перемещайтесь клавишами WASD или стрелками, перетаскивайте поле мышью, колесо — масштаб.', 'Подтвердите кнопкой «Подтвердить» или повторным нажатием на клетку. Перетаскивайте поле пальцем, масштаб — двумя пальцами.'],
    ['наведите на пожар', 'нажмите на пожар']],
  zh: [
    ['用 <b>WASD</b> 或<b>方向键</b>（或拖动）移动，滚轮缩放。', '<b>拖动</b>可移动地图，<b>双指</b>缩放。'],
    ['（点击它，或按它的数字键）', '（点按它）'],
    ['按<b>确认</b>或回车。（再次点击同一格也能确认。）', '点按<b>确认</b>。（再次点按同一格也能确认。）'],
    ['按 <b>V</b>（或 ▦ 按钮）查看整张地图的可燃物载量；再按一次 V 切换回来。', '点按 <b>▦</b> 查看整张地图的可燃物载量；再点一次切换回来。'],
    ['把鼠标悬停在一片老而密', '点按一片老而密'], ['所有会被烧的格子。点击它，然后确认。', '所有会被烧的格子。然后确认。'],
    ['继续结束回合 (E) ', '继续结束回合，'],
    ['用回车、“确认”按钮或再次点击该格确认。用 WASD 或方向键移动，拖动平移，滚轮缩放。', '用“确认”按钮或再次点按该格确认。拖动可移动地图，双指缩放。'],
    ['把鼠标移到火上', '点按一处火']]
};
// newer texts, used on every device: English, then the languages in TOUCH_L
const EXTRA = {
  "Winter review (E)": ["Winter review (E)", "Winterbilanz (E)", "Balance de invierno (E)", "Bilan d'hiver (E)", "Bilancio invernale (E)", "Vinteroppsummering (E)", "Vinterbokslut (E)", "Зимний обзор (E)", "冬季总结 (E)"],
  "Back to the map": ["Back to the map", "Zurück zur Karte", "Volver al mapa", "Retour à la carte", "Torna alla mappa", "Tilbake til kartet", "Tillbaka till kartan", "Назад к карте", "返回地图"],
  "The snow melts": ["The snow melts", "Der Schnee schmilzt", "La nieve se derrite", "La neige fond", "La neve si scioglie", "Snøen smelter", "Snön smälter", "Снег тает", "积雪融化"],
  "Fires under the snow": ["Fires under the snow", "Feuer unter dem Schnee", "Fuegos bajo la nieve", "Feux sous la neige", "Fuochi sotto la neve", "Branner under snøen", "Bränder under snön", "Пожары под снегом", "雪下余火"],
  "<b>Fires smouldering under the snow: {n}.</b> Each glowing tile comes up as a zombie fire in spring.": ["<b>Fires smouldering under the snow: {n}.</b> Each glowing tile comes up as a zombie fire in spring.", "<b>Schwelende Feuer unter dem Schnee: {n}.</b> Auf jedem glühenden Feld bricht im Frühling ein Zombiefeuer aus.", "<b>Fuegos latentes bajo la nieve: {n}.</b> En cada casilla brillante surgirá un incendio zombi en primavera.", "<b>Feux qui couvent sous la neige : {n}.</b> Sur chaque case rougeoyante, un feu zombie surgira au printemps.", "<b>Fuochi che covano sotto la neve: {n}.</b> Da ogni casella ardente in primavera emergerà un incendio zombie.", "<b>Branner som ulmer under snøen: {n}.</b> På hver glødende rute bryter en zombiebrann ut til våren.", "<b>Bränder som pyr under snön: {n}.</b> På varje glödande ruta bryter en zombiebrand ut till våren.", "<b>Тлеющие под снегом пожары: {n}.</b> Весной на каждой светящейся клетке вспыхнет зомби-пожар.", "<b>雪下阴燃的火：{n} 处。</b>每个发光的格子都会在春天冒出僵尸火。"],
  "No fire survived under the snow this year, so no zombie fires will come up in spring.": ["No fire survived under the snow this year, so no zombie fires will come up in spring.", "Dieses Jahr hat kein Feuer unter dem Schnee überlebt. Im Frühling gibt es also keine Zombiefeuer.", "Este año ningún fuego sobrevivió bajo la nieve, así que en primavera no habrá incendios zombi.", "Cette année, aucun feu n'a survécu sous la neige : pas de feux zombies au printemps.", "Quest'anno nessun fuoco è sopravvissuto sotto la neve, quindi in primavera non ci saranno incendi zombie.", "Ingen branner overlevde under snøen i år, så det kommer ingen zombiebranner til våren.", "Ingen brand överlevde under snön i år, så det kommer inga zombiebränder i vår.", "В этом году под снегом не уцелел ни один пожар, поэтому весной зомби-пожаров не будет.", "今年没有火在雪下存活，春天不会出现僵尸火。"],
  "A fire is smouldering under the snow here. It comes up as a zombie fire in spring.": ["A fire is smouldering under the snow here. It comes up as a zombie fire in spring.", "Hier schwelt ein Feuer unter dem Schnee. Im Frühling bricht es als Zombiefeuer aus.", "Aquí hay un fuego latente bajo la nieve. En primavera surgirá como incendio zombi.", "Un feu couve ici sous la neige. Il surgira au printemps sous forme de feu zombie.", "Qui un fuoco cova sotto la neve. In primavera emergerà come incendio zombie.", "Her ulmer en brann under snøen. Til våren bryter den ut som en zombiebrann.", "Här pyr en brand under snön. I vår bryter den ut som en zombiebrand.", "Здесь под снегом тлеет пожар. Весной он вспыхнет как зомби-пожар.", "这里的雪下有火在阴燃，春天会以僵尸火的形式冒出来。"],
  "Details": ["Details", "Details", "Detalles", "Détails", "Dettagli", "Detaljer", "Detaljer", "Подробнее", "详情"],
  "Tap an outlined tile on the map.": ["Tap an outlined tile on the map.", "Tippe auf ein umrandetes Feld auf der Karte.", "Toca una casilla con borde en el mapa.", "Touchez une case entourée sur la carte.", "Tocca una casella bordata sulla mappa.", "Trykk på en rute med kant på kartet.", "Tryck på en ruta med kant på kartan.", "Нажмите на обведённую клетку на карте.", "点按地图上带边框的格子。"],
  "Forecast and allies": ["Forecast and allies", "Vorhersage und Verbündete", "Pronóstico y aliados", "Prévisions et alliés", "Previsioni e alleati", "Varsel og allierte", "Prognos och allierade", "Прогноз и союзники", "预报与盟友"],
  "Continue your run": ["Continue your run", "Lauf fortsetzen", "Continuar tu partida", "Continuer votre partie", "Continua la partita", "Fortsett runden", "Fortsätt omgången", "Продолжить забег", "继续本局"],
  "Wave {w}, year {y}, {d}, {hp} HP. Starting a new run replaces it.": ["Wave {w}, year {y}, {d}, {hp} HP. Starting a new run replaces it.", "Welle {w}, Jahr {y}, {d}, {hp} HP. Ein neuer Lauf ersetzt ihn.", "Oleada {w}, año {y}, {d}, {hp} HP. Empezar otra partida la reemplaza.", "Vague {w}, année {y}, {d}, {hp} HP. Une nouvelle partie la remplace.", "Ondata {w}, anno {y}, {d}, {hp} HP. Una nuova partita la sostituisce.", "Bølge {w}, år {y}, {d}, {hp} HP. En ny runde erstatter den.", "Våg {w}, år {y}, {d}, {hp} HP. En ny omgång ersätter den.", "Волна {w}, год {y}, {d}, HP: {hp}. Новый забег заменит его.", "第 {w} 波，第 {y} 年，{d}，{hp} HP。开始新的一局会覆盖它。"],
  "Save and go to the menu": ["Save and go to the menu", "Speichern und zum Menü", "Guardar e ir al menú", "Enregistrer et aller au menu", "Salva e vai al menu", "Lagre og gå til menyen", "Spara och gå till menyn", "Сохранить и выйти в меню", "保存并返回菜单"],
  "Your progress": ["Your progress", "Dein Fortschritt", "Tu progreso", "Votre progression", "I tuoi progressi", "Fremgangen din", "Dina framsteg", "Ваш прогресс", "你的进度"],
  "Your run, best score, unlocked levels and field notes are saved automatically in this browser. To play on another device, or to share a computer, save them to a file and load it there.": ["Your run, best score, unlocked levels and field notes are saved automatically in this browser. To play on another device, or to share a computer, save them to a file and load it there.", "Dein Lauf, dein Rekord, freigeschaltete Stufen und Notizen werden automatisch in diesem Browser gespeichert. Um auf einem anderen Gerät zu spielen oder einen Computer zu teilen, speichere sie in einer Datei und lade sie dort.", "Tu partida, tu récord, los niveles desbloqueados y las notas se guardan automáticamente en este navegador. Para jugar en otro dispositivo o compartir un ordenador, guárdalos en un archivo y cárgalo allí.", "Votre partie, votre record, les niveaux débloqués et les notes sont enregistrés automatiquement dans ce navigateur. Pour jouer sur un autre appareil ou partager un ordinateur, enregistrez-les dans un fichier et chargez-le là-bas.", "La partita, il record, i livelli sbloccati e le note vengono salvati automaticamente in questo browser. Per giocare su un altro dispositivo o condividere un computer, salvali in un file e caricalo lì.", "Runden, rekorden, opplåste nivåer og notater lagres automatisk i denne nettleseren. For å spille på en annen enhet, eller dele en datamaskin, lagre dem i en fil og last den inn der.", "Omgången, rekordet, upplåsta nivåer och anteckningar sparas automatiskt i den här webbläsaren. För att spela på en annan enhet, eller dela en dator, spara dem i en fil och ladda den där.", "Забег, рекорд, открытые уровни и заметки автоматически сохраняются в этом браузере. Чтобы играть на другом устройстве или делить один компьютер, сохраните их в файл и загрузите его там.", "你的本局、最佳成绩、已解锁难度和笔记会自动保存在此浏览器中。要在其他设备上玩，或多人共用一台电脑，请保存为文件并在那里载入。"],
  "Save to a file": ["Save to a file", "In Datei speichern", "Guardar en archivo", "Enregistrer dans un fichier", "Salva su file", "Lagre til fil", "Spara till fil", "Сохранить в файл", "保存到文件"],
  "Load a file": ["Load a file", "Datei laden", "Cargar archivo", "Charger un fichier", "Carica un file", "Last inn fil", "Ladda en fil", "Загрузить файл", "载入文件"],
  "Progress loaded.": ["Progress loaded.", "Fortschritt geladen.", "Progreso cargado.", "Progression chargée.", "Progressi caricati.", "Fremgang lastet inn.", "Framsteg laddade.", "Прогресс загружен.", "进度已载入。"],
  "This is not a saved game from Boreal Fire Seasons.": ["This is not a saved game from Boreal Fire Seasons.", "Das ist kein Spielstand von Boreal Fire Seasons.", "Esto no es una partida guardada de Boreal Fire Seasons.", "Ce n'est pas une sauvegarde de Boreal Fire Seasons.", "Questo non è un salvataggio di Boreal Fire Seasons.", "Dette er ikke et lagret spill fra Boreal Fire Seasons.", "Det här är inte ett sparat spel från Boreal Fire Seasons.", "Это не сохранение Boreal Fire Seasons.", "这不是 Boreal Fire Seasons 的存档。"]
};
function touchTexts(lang) {
  const i = Math.max(0, TOUCH_L.indexOf(lang)), d = I18N[lang] || (I18N[lang] = { ui: {} }), ui = d.ui || (d.ui = {});
  for (const k in EXTRA) ui[k] = EXTRA[k][i];
  if (!TOUCH) return;
  for (const k of TOUCH_KEYS) ui[k] = (ui[k] || k).replace(/ ?[(（][^()（）]+[)）]/, '');
  const swap = s => { for (const [a, b] of TOUCH_PART[TOUCH_L[i]]) s = s.replace(a, b); return s; };
  for (const k in ui) ui[k] = swap(ui[k]);
  if (d.howto) d.howto.forEach(h => { h[1] = swap(String(h[1])); });
  if (lang === 'en') { for (const h of HOWTO) h[1] = swap(h[1]); touchSwap = swap; }   // English lives in the code, so T() swaps it on the way out
  for (const k in TOUCH_FULL) ui[k] = TOUCH_FULL[k][i];
}
touchTexts(LANG);
