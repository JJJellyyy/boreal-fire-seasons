// ---------- Boreal Fire Seasons: game data ----------
// Everything that is "content" lives here: map size, tile types, seasons, bosses, cards, allies, field notes, references.

// The century on a map of hexagons.
// Map size depends on the region you pick. These are recomputed by setMapSize().
let W = 20, H = 13;
const TW = 40, TH = 26;          // width of a hexagon and distance between rows, in world pixels (3/4 view: tiles are squashed)
const SKY = 104;                 // world pixels of sky + backdrop above the board
let BOARD_Y = 0, WORLD_W = 0, WORLD_H = 0;
const FRONT = 26;                // height of the soil cross-section at the front edge
function setMapSize(w, h) { W = w; H = h; BOARD_Y = SKY + 10; WORLD_W = W * TW + TW / 2; WORLD_H = BOARD_Y + H * TH + FRONT; }
setMapSize(20, 13);
const MAP_START = [20, 13];   // the practice region
// The region you look after. Bigger regions have more forest, more communities and a bigger budget.
const DIFFS = {
  easy:{name:'Small',size:[16,10],towns:2},
  medium:{name:'Medium',size:[22,13],towns:3},
  hard:{name:'Large',size:[28,17],towns:4}
};
const RADIO_R = 15;   // radio tower range in tiles

// Hexagons with a point at the top. x = column, y = row; every odd row sits half a tile to the right.
// Six directions, clockwise from north-east. Every neighbour shares a full side, so there are no corner neighbours.
const DIRN = ['north-east','east','south-east','south-west','west','north-west'];
const ARROW = ['↗','→','↘','↙','←','↖'];
const DIRA = [30, 90, 150, 210, 270, 330];                                        // compass angle of each direction
const DIRV = [[.5,-.87],[1,0],[.5,.87],[-.5,.87],[-1,0],[-.5,-.87]];               // the same as a vector (y points down)
const HEXQ = [[1,-1],[1,0],[0,1],[-1,1],[-1,0],[0,-1]];                           // the same as a step in (q, row)
const hexQ = (x, y) => x - (y - (y & 1)) / 2;                                     // slanted column number, used for steps and distances
const hexStep = (x, y, d, n = 1) => { const q = hexQ(x, y) + HEXQ[d][0] * n, r = y + HEXQ[d][1] * n; return [q + (r - (r & 1)) / 2, r]; };
const FWI_N = ['Low','Moderate','High','Very high','Extreme'];
const FWI_C = ['#3fae4a','#2f7fd6','#f2c230','#f08a24','#e0322a'];
const DRY = [0.35,0.6,0.9,1.25,1.7];

const FT = {
  spruce:{name:'Black spruce',flam:1.3,max:5,crown:1,note:'f_spruce',desc:'Dense conifer with branches down to the ground. Prone to crown fire.'},
  pine:{name:'Jack pine',flam:1.1,max:4,crown:1,note:'f_pine',desc:'Its resin-sealed cones open in fire heat, so it regrows fast after a burn.'},
  aspen:{name:'Aspen & birch',flam:0.45,max:3,note:'f_aspen',desc:'Moist broadleaf trees. A natural green firebreak.'},
  peat:{name:'Peatland',flam:0.7,max:4,note:'f_peat',desc:'Wet, carbon-rich ground. Smoulders slowly and can survive the winter.'},
  grass:{name:'Regrowth',flam:0.9,max:2,note:'f_grass',desc:'Fireweed and seedlings after a fire. Burns fast but weakly.'},
  water:{name:'Lake',flam:0,max:0,desc:'Water bombers scoop here. Does not burn.'},
  town:{name:'Community',flam:1.0,max:2,desc:'People live here. Fire here lowers community health.'},
  burned:{name:'Burned',flam:0,max:0,desc:'Recently burned. No fuel left; it regrows in the coming decade.'},
  brk:{name:'Fuel break',flam:0,max:0,desc:'Cleared strip. Fire cannot burn it this decade, but clearing costs ecosystem health and carbon.'}
};

const SEASONS = [
  // A round is one fire period that stands for a decade: four short seasons, with a boss in late summer.
  {k:'spring',name:'Spring planning',turns:1,fwi:0,plan:1,light:[0,0],human:[0,0]},
  {k:'summer',name:'Early summer',turns:1,fwi:2,light:[1,2],human:[2,3]},
  {k:'summer',name:'Midsummer',turns:2,fwi:3,light:[2,3],human:[1,3]},
  {k:'autumn',name:'Late summer',turns:1,fwi:2,boss:1,light:[1,2],human:[1,2]}
];
const WIND_YEARS = 1;   // rounds: the wind keeps one direction for a whole round, so fuel breaks can be planned against it
const HAND_MAX = 4;     // cards drawn each turn (and the most you can hold)   
const PRACTICE_SEASONS = [
  {k:'spring',name:'Practice spring',turns:3,fwi:1,light:[0,0],human:[1,1]},
  {k:'summer',name:'Practice summer',turns:3,fwi:2,light:[1,1],human:[0,0]}
];

const BOSSES = {
  heat:{name:'Heat Dome',text:'Fire danger +2. Burning fires flare up, a hot, dry storm lights a new fire, and there is an extra lightning strike.',note:'heat'},
  drought:{name:'Flash Drought',text:'Fire danger +1. All fuel +1. Dry lightning sets 2 peat fires. Lakes are low: Water Bombers cost +1.',note:'drought'},
  arson:{name:'The Arsonist',text:'A fire is already burning near a community, and 3 more arson fires are set. They always light, and start at high intensity, unless a patrol is there.',note:'arson'},
  compound:{name:'Compound Summer',text:'The last summer brings heat and drought together. Fire danger +2, all fuel +1, storms light 2 new fires in the forest and 3 in peat. Water Bombers cost +1.',note:'heat'}
};
const BOSS_ORDER = ['heat','drought','arson'], FINAL_BOSS = 'compound';   // pyroCb is not a boss: it happens when 3+ crown fires touch

// ---------- references (numbered like a journal; [n] in text becomes a clickable superscript) ----------
const REFS = [
  null,
  {t:'Environment and Climate Change Canada. Forest fires and lightning.', u:'https://www.canada.ca/en/environment-climate-change/services/lightning/forest-fires.html'},
  {t:'Natural Resources Canada, CWFIS. Canadian Forest Fire Weather Index (FWI) System.', u:'https://cwfis.cfs.nrcan.gc.ca/background/summary/fwi'},
  {t:'Stocks, B.J. et al. (2003) Large forest fires in Canada, 1959–1997. J. Geophys. Res. 108(D1).', u:'https://doi.org/10.1029/2001JD000484'},
  {t:'Natural Resources Canada. Fire ecology.', u:'https://natural-resources.canada.ca/forest-forestry/wildland-fires/fire-ecology'},
  {t:'Scholten, R.C. et al. (2021) Overwintering fires in boreal forests. Nature 593, 399–404.', u:'https://doi.org/10.1038/s41586-021-03437-y'},
  {t:'VU Amsterdam (2025) How zombie fires survive the winter.', u:'https://vu.nl/en/news/2025/how-zombie-fires-survive-the-winter'},
  {t:'FireSmart BC. Homeowner\'s FireSmart Manual (Home Ignition Zone).', u:'https://firesmartbc.ca/wp-content/uploads/2021/05/FireSmartBC_HomeownersManual_Printable.pdf'},
  {t:'Natural Resources Canada (2024) Canada\'s record-breaking wildfires in 2023: a fiery wake-up call.', u:'https://natural-resources.canada.ca/simply-science/canadas-record-breaking-wildfires-2023-fiery-wake-call/25303'},
  {t:'Peterson, D.A. et al. (2018) The 2017 North American wildfire season: unprecedented pyroCb activity. npj Clim. Atmos. Sci. 1, 30.', u:'https://doi.org/10.1038/s41612-018-0039-3'},
  {t:'Turetsky, M.R. et al. (2015) Global vulnerability of peatlands to fire and carbon loss. Nature Geoscience 8, 11–14.', u:'https://doi.org/10.1038/ngeo2325'},
  {t:'Natural Resources Canada, CWFIS. Fire Behaviour Prediction (FBP) System.', u:'https://cwfis.cfs.nrcan.gc.ca/background/summary/fbp'},
  {t:'Parks Canada. Fire management and prescribed fire.', u:'https://parks.canada.ca/fire'},
  {t:'Canadair CL-415 (water bomber), overview and specifications.', u:'https://en.wikipedia.org/wiki/Canadair_CL-415'},
  {t:'2021 Western North America heat wave (heat dome), overview.', u:'https://en.wikipedia.org/wiki/2021_Western_North_America_heat_wave'},
  {t:'Fire retardant (long-term retardants based on ammonium phosphate), overview.', u:'https://en.wikipedia.org/wiki/Fire_retardant'},
  {t:'Canadian Interagency Forest Fire Centre (CIFFC).', u:'https://ciffc.ca/'},
  {t:'University of Alberta (2021) Five things I\'ve learned about good fire: Amy Cardinal Christianson.', u:'https://www.ualberta.ca/en/newtrail/people/five-things-ive-learned-about-good-fire.html'},
  {t:'NWCG Fire Behavior Field Reference Guide (PMS 437). Spotting fire behavior.', u:'https://www.nwcg.gov/publications/pms437/crown-fire/spotting-fire-behavior'},
  {t:'NWCG S-131, Lookouts, Communications, Escape Routes and Safety Zones (LCES), student reference.', u:'https://training.nwcg.gov/dl/s131/s-131-lces-student-reference.pdf'},
  {t:'InciWeb (US interagency wildfire information). Wildfire terminology: fire line, hand line.', u:'https://inciweb.wildfire.gov/terminology'},
  {t:'National Interagency Fire Center (NIFC). Helicopters.', u:'https://www.nifc.gov/resources/aircraft/helicopters'},
  {t:'Government of Alberta. How we fight wildfires.', u:'https://www.alberta.ca/how-we-fight-wildfires.aspx'},
  {t:'University of Alberta (2024) New study shows drought drives overnight burning of wildfires.', u:'https://www.ualberta.ca/en/folio/2024/03/the-night-might-not-save-us-new-study-shows-drought-drives-overnight-burning-of-wildfires.html'},
  {t:'Government of British Columbia. Wildfire response types and attack methods.', u:'https://www2.gov.bc.ca/gov/content/safety/wildfire-status/wildfire-response/management-strategies/response-types-attack-methods'},
  {t:'USDA Forest Service. Foam vs fire (use of foam on wildland fires).', u:'https://www.fs.usda.gov/eng/pubs/pdf/93511208.pdf'},
  {t:'Natural Resources Canada. Fire management.', u:'https://natural-resources.canada.ca/forest-forestry/wildland-fires/fire-management'},
  {t:'Government of the Northwest Territories. Assessing wildland fires.', u:'https://www.gov.nt.ca/ecc/en/services/wildfire-operations/assessing-wildland-fires'},
  {t:'Walker, X.J. et al. (2019) Increasing wildfires threaten historic carbon sink of boreal forest soils. Nature 572, 520–523.', u:'https://doi.org/10.1038/s41586-019-1474-y'},
  {t:'Bloomberg Businessweek (2016) Canada\'s $6.9 billion wildfire is the size of Delaware, and still out of control (Fort McMurray).', u:'https://www.bloomberg.com/features/2016-wildfire-fort-mcmurray/'},
  {t:'Fairfax, E. and Whittle, A. (2020) Smokey the Beaver: beaver-dammed riparian corridors stay green during wildfire throughout the western United States. Ecological Applications 30(8), e02225.', u:'https://experts.umn.edu/en/publications/smokey-the-beaver-beaver-dammed-riparian-corridors-stay-green-dur/'},
  {t:'Fairfax, E. et al. (2024) Impacts of beaver dams on riverscape burn severity during megafires in the Rocky Mountain region. GSA Special Paper 562, 131–151.', u:'https://experts.umn.edu/en/publications/impacts-of-beaver-dams-on-riverscape-burn-severity-during-megafir/'},
  {t:'University of Alberta (2008) Beavers and open water during drought in Elk Island National Park (Hood and Bayley, Biological Conservation).', u:'https://www.eurekalert.org/news-releases/548606'}
];

// Explainers ramp up from basic to advanced: an automatic note waits until enough simpler ones have been shown.
// Tier 1 is basic (fire danger, what a crew does), tier 2 needs some context, tier 3 is advanced.
const NOTE_TIER = { fwi:1, wind:1, crew:1, heli:1, ia:1, human:1, lightning:1, bomber:1, rxburn:1, firesmart:1, zones:1, carbon:2, night:2, aspen:1, peat:1, beaver:1,
  crown:2, spot:2, lces:2, smoke:2, regrowth:2, mosaic:2, heat:2, drought:2, arson:2, fuel:3, zombie:3, climate:3, pyrocb:3 };
const NOTE_NOW = ['fwi', 'lces', 'zones'];   // fire danger (the first thing to learn) and crew safety are never held back
// Field notes: [title, text with [n] citations, diagram id, optional caption under the diagram]
const NOTES = {
  zones:['Not every fire is fought','Fire agencies in Canada put people, homes and valuable places first. A fire in remote forest may be left to burn itself out [26]. That does not mean nobody looks: in the Northwest Territories every fire is assessed, and then it is monitored, held back where it threatens something, or fully suppressed [27]. In this game the pale line is the edge of the protection zone around the communities. Outside it, aircraft cost 1 more, and a fire that burns old forest makes room for young forest.','mosaic','A landscape with fire in it is a patchwork of young and old forest.'],
  carbon:['Fire and carbon','Boreal soils store old carbon that has survived many fires. After the 2014 fires in the Northwest Territories, researchers found that older forests kept this old carbon, but in some dry forests that burned again before they were 60 years old, it was lost [28]. Peat holds even more, and dry peat can smoulder for a long time [10]. In this game every burned tile lowers the climate score. Regrowth earns most of it back over the decades, but burned peat hardly recovers.','peat'],
  fwi:['Fire danger','Canada rates fire danger every day with the Fire Weather Index (FWI) System [2]. It combines temperature, relative humidity (how much moisture is in the air), wind and rain to estimate how dry the fuels are and how fast a fire could spread [2]. Higher danger means fires start more easily and spread faster.','fwi'],
  wind:['Wind','Wind tilts flames forward and pushes hot air into unburned fuel, so fires race downwind, spread more slowly to the sides and barely creep upwind [11].','wind'],
  lightning:['Lightning fires','Lightning starts about 45% of Canada\'s wildfires but causes about 81% of the area burned [1]. Strikes hit remote forest, often many at once, so fires can grow before anyone reaches them [1].','lightning','Top bar: share of all fires that lightning starts (45%). Bottom bar: share of all area burned by those fires (81%).'],
  human:['Human-caused fires','People start about 55% of Canada\'s wildfires, from campfires, sparks, vehicles and debris burning [1]. They burn a smaller share of the area (about 19%) because they start close to roads and towns, where they are found and put out quickly [1]. They are also the fires we can prevent.','human','Top bar: share of all fires that people start (55%). Bottom bar: share of all area burned by those fires (19%).'],
  lces:['Firefighter safety (LCES)','Every wildland firefighter works by LCES: Lookouts, Communications, Escape routes and Safety zones [19]. Crews post a lookout, keep radio contact, know their ways out, and pick safety zones such as already-burned ground, lakes or big clearings [19]. A crown fire can move faster than a crew can walk out, and being trapped by fire is one of the deadliest things that can happen on a fireline. Firefighters lose their lives in real fires. No forest and no building is worth a life. In this game, a crew next to water, within a lookout\'s view, or with unburned ground beside it can always get out.','crown','Crown fire moves through the canopy faster than people can walk out.'],
  spot:['Spot fires','Intense fires loft burning bark and embers (firebrands) that land ahead of the flames and start new spot fires, so a fire can jump roads, rivers and fuel breaks [18]. Crown fires in strong wind throw them farthest [18]. In this game an intense fire can jump 2 tiles downwind and a crown fire 2 to 3 tiles, so a fuel break facing the wind needs to be wide. A river stops a low fire, but embers from an intense or crown fire can cross it. In 2016 the Fort McMurray fire in Alberta jumped the Athabasca River, which is about 1 km wide [29].','spot','Embers ride the wind ahead of the fire front.'],
  crew:['Ground crews','Wildland firefighters attack the edge of a fire with hand tools, pumps and hoses. They scrape a fireguard down to bare mineral soil, so the fire has nothing left to burn when it reaches the line [20]. Crews can safely fight surface fires, but not crown fires, and every crew works by LCES: Lookouts, Communications, Escape routes and Safety zones [19]. In this game a stationed crew stays for good and marches toward the nearest fire it is ordered to fight.','crew','A crew scrapes a fireguard to bare soil. The surface fire reaches it and goes out.'],
  night:['Fires at night','Nights are usually cooler and more humid, and that slows wildfires down. But researchers in Canada found that drought now keeps some large fires burning all night: very dry fuel is the main cause [23]. A fire that never rests is harder to contain and wears out crews. In this game, Night Shift gives your crews an extra move and attack in the same turn.','crew'],
  crown:['Crown fire','A crown fire has climbed from the ground into the treetops. Black spruce keeps dead branches down to the ground (ladder fuels), so crown fires are common in the boreal [11]. They are far too intense for ground crews to attack directly.','crown'],
  rxburn:['Prescribed burning','A prescribed burn is a planned fire, lit only when weather, fuel moisture and wind are inside a written plan (the "prescription") [12]. Most planned burns are low surface fires: they clear litter, moss, deadfall and the small understorey trees that act as ladders into the crowns, while most big trees survive. Later wildfires there stay on the ground and burn weaker. In hot, dry weather a burn can escape.','rxburn'],
  regrowth:['Fire renews the forest','Fire is a natural part of Canada\'s forests [4]. Jack pine cones are sealed with resin and need intense heat to release their seeds, and aspen and birch resprout from roots and stumps after a burn [4].','regrowth'],
  fuel:['Fuel build-up','Forest that has not burned for a long time keeps adding dead wood and dense trees [4]. Putting out every fire lets fuel pile up, so later fires can burn more intensely.','fuel'],
  zombie:['Zombie fires','Some fires survive the winter, smouldering underground beneath the snow, and flare up again in spring [5]. They are more likely after hot summers with lots of burning [5], and they smoulder in peat and also in roots and buried wood in dry upland forest [6]. In this game a fire that smoulders through the winter burns deeper into the ground, so you lose extra carbon there. It is out before the next fire season.','zombie'],
  pyrocb:['PyroCb','A pyrocumulonimbus (pyroCb) is a thunderstorm made by the heat of a fire. It can throw lightning, create sudden erratic winds and inject smoke as high as the stratosphere [9]. In this game a pyroCb forms when 2 or more crown fires touch and intense fire burns right around them.','pyrocb'],
  heat:['Heat dome','A heat dome is a ridge of high pressure that traps hot air for days and dries fuels very quickly. Western Canada\'s 2021 heat dome set temperature records and was accompanied by severe fires [14].','heat'],
  drought:['Drought','Drought dries out deep soil and peat layers, so fires burn deeper and longer and become very hard to put out [10].','drought'],
  arson:['Arson','Arson is one of the human causes of wildfire [1]. Patrols and people reporting smoke early help stop these fires while they are still small.','arson'],
  aspen:['Green firebreaks','Aspen and birch leaves hold a lot of water, and FireSmart guidance recommends these broadleaf trees because they burn far less readily than conifers [7]. Broadleaf stands slow fire down.','aspen'],
  smoke:['Smoke','Wildfire smoke harms health far from the flames. Smoke from Canada\'s record 2023 fire season drifted across North America and reached Europe [8].','smoke'],
  firesmart:['FireSmart','FireSmart divides the land around a home into zones: keep the first 1.5 m free of anything that burns, thin and clean up out to 10 m, and reduce fuel out to 30 m [7]. Fire-resistant roofs and clean gutters matter most [7].','firesmart'],
  heli:['Helitack','Helitack means fighting fire from helicopters. A helicopter carries a bucket on a long line, fills it at a lake or reservoir close to the fire, and drops the water precisely on the fire\'s edge, working closely with firefighters on the ground [21][22]. A bucket holds much less than a water bomber, roughly 700 to 2,600 litres depending on the helicopter [21], but a nearby dip site means many quick drops. Helicopters also fly firefighters and equipment to remote fires [22]. In this game the Helitack Bucket cuts a fire by 1 and is free within 3 km of a lake.','heli','The helicopter dips its bucket in the lake, carries it over and drops it on the fire.'],
  bomber:['Superscooper','Canada\'s CL-415 water bomber skims a lake and scoops about 6,000 litres of water in seconds, then drops it on the fire [13]. Nearby lakes mean many more drops per hour.','bomber'],
  ia:['Initial attack','Fast first response keeps most wildfires small. In Canada only about 3% of fires grow beyond 200 hectares, yet those few cause about 97% of the area burned [3].','ia','Left bar: all fires, with the 3% that grow past 200 ha in red. Right bar: all area burned, with the 97% those few fires cause in red.'],
  climate:['A warming climate','Climate change is making fire seasons longer and extreme fire weather more common in Canada [8]. In this game fire danger goes up a step in decade 4 and again in decade 8. What one region does cannot stop that: the climate score counts your own land\'s carbon, not the weather.','climate'],
  mosaic:['Forest mosaic','A boreal landscape is a patchwork of young, middle-aged and old forest, and its diversity comes from the many fires that burned it over time [4]. Ecosystem health scores best with about a quarter young forest (under 30 years), a third middle-aged and the rest old (over 80 years). With no fire at all, young forest disappears within a few decades.','mosaic'],
  beaver:['Beavers and fire','A beaver dam turns a stream into a pond and soaks the ground around it. In five large wildfires in the western United States, plants along streams without beaver dams lost about three times as much green as plants beside dams [30]. During three very large fires in 2020, places with dams also burned less severely [31]. In a boreal park in Alberta, places with beavers held about 60% more open water during drought than the same places did in earlier droughts without them [32]. Beavers help, but they do not stop every fire: embers can still fly over a pond.','beaver'],
  peat:['Peatlands','Peatlands store huge amounts of carbon built up over thousands of years. When they dry out they can smoulder for long periods and release that carbon [10]. Rewetting drained peat makes it much harder to burn.','peat'],
  f_spruce:['Black spruce','Black spruce keeps dead branches all the way down its trunk. These ladder fuels let a surface fire climb into the crown, which is why black spruce forests often burn as crown fires [11]. Its cones are semi-serotinous, so it can re-seed after fire [4].','f_spruce'],
  f_pine:['Jack pine','Jack pine depends on fire to regenerate: its serotinous cones need extreme heat to release their seeds [4]. After a fire, seeds land on the fresh ash and a new stand starts.','f_pine'],
  f_aspen:['Aspen & birch','Aspen and birch are broadleaf trees with moist leaves; they burn far less readily than conifers [7] and resprout quickly from roots and stumps after a fire [4].','f_aspen'],
  f_peat:['Peatland fuel','Peat is partly decayed plant material that builds up in wet ground. When it dries, fire can smoulder through it underground for a long time, releasing stored carbon [10].','f_peat'],
  f_grass:['Regrowth','Right after a fire, open ground fills with fireweed, grasses and seedlings. These light fuels let fire run quickly but with low intensity, and the patch soon greens up again [4].','f_grass']
};

// How-to-play pages (shown from the ? menu and at the start of a run)
const HOWTO = [
  ['Goal','Look after one stretch of boreal forest for a century and reach the highest score you can. A run is always 10 rounds, and every round stands for 10 years. Nothing ends the run early: if things go wrong, you see what that does to the land and carry on. At the end you watch the whole century as a timelapse.'],
  ['Your score','You get one score out of 1000. It combines three scores out of 100: community health, ecosystem health and climate. Each is an average over all 10 decades, and later decades count more. They are multiplied, not added, so your weakest one counts most: you cannot give up the towns to save the forest, or the other way round. The land and its people bring up to 900 points. Goals bring up to 100 more: 5 for every star.'],
  ['Community health','Starts at 100. Fire in a community, heavy smoke and the loss of a crew lower it. It is scored at the end of every decade, and then the communities rebuild 10 points.'],
  ['Ecosystem health','Best with about 25% young forest (under 30 years), 35% middle-aged and 40% old (over 80 years). Forest needs fire to stay young in places. Put out everything and it all grows old; burn too much and the old forest is gone. Fuel breaks lower it, and planned fire adds up to 10 points. The small arrow shows where the score goes this winter if nothing else burns.'],
  ['Climate','The carbon your land keeps. A surface fire costs little, a crown fire more, and burning peat costs most. Forest that burns again while it is still young also loses extra. Regrowth takes most of it back up over the next decades, but peat barely recovers within a century.'],
  ['The two zones','The pale line on the map is the protection zone, 2 tiles around every community. Everything outside it is remote forest. Aircraft and other Suppress cards cost 1 more there. You decide which remote fires to monitor and which to fight.'],
  ['Orders for crews','Stationed crews follow one standing order, on the button above End turn: protect communities (they only go to fires in or next to the protection zone) or fight every fire. You can switch at any time.'],
  ['A round','Spring is calm: plan and prepare. Then come early summer, midsummer and late summer, with a boss in late summer. Midsummer lasts two turns, the others one. In winter the decade is scored and the forest grows 10 years older. You pick a card after early summer and after late summer.'],
  ['Goals','Every decade has one goal with two stars. The first goal is set, then you choose one of three. A star is worth 5 points at the end, and it helps the strategy it belongs to. Beating a hard boss also gives a star. At most 20 stars count.'],
  ['Strategies','Cards belong to one of five strategies: air attack, ground crews, good fire, intel and community. Every card you play gives its strategy 1 point, or 3 if it stays on the map for good. At 8, 24 and 50 points you gain something for the rest of the run. Click a strategy in the side panel to see what comes next.'],
  ['Experts','In decades 1, 3, 5 and 7 three experts offer to join you. There are 12, and each one is offered only once in a run: whoever you pass on will not come back. Every expert brings a strong gain and a price. You may also turn all three down and take a card instead.'],
  ['Budget','Every card costs budget (the yellow number). You get a fresh budget every turn, and unspent budget is lost. If a card is no use right now, pick it and press Swap (X): for 1 budget it goes to the discard pile and you draw another one.'],
  ['Turns','Markers show where a fire will try to start: a campfire (human-caused) or a lightning bolt. The number is the chance that the fuel there catches. Play your cards, then end the turn: new fires start, and fires spread with the wind and grow when fire danger is High or worse. The wind keeps one direction for the whole round.'],
  ['Fire forecast','Tiles with an orange dashed outline will probably catch fire from their neighbours when you end the turn: 1 flame is a fair chance, 3 flames is very likely. Glowing arcs show where embers may land: 2 tiles downwind from intense fires, up to 3 from crown fires. Rivers stop low fires. Intense and crown fires can throw embers over them. A red outline marks homes in danger.'],
  ['Your deck','You draw 4 cards every turn. When the draw pile is empty, the discard pile is shuffled back in. You can play each card only once per turn. A new card goes on top of the draw pile. Plans stay active until winter. Cards marked "used up" and plans come back to your deck every spring. Crews, patrols, towers and FireSmart homes stay on the map for good, and their cards leave your deck.'],
  ['Playing a card','Click a card, then a highlighted tile, or drag the card onto the map. The coloured area shows what it will hit. Confirm with Enter, the Confirm button, or by clicking the tile again. Move around with WASD or the arrow keys, drag to pan, and scroll to zoom. The Undo button (U) takes a card back, as long as it has not shown you anything new. Click Draw or Discard to see the cards in those piles.'],
  ['Fire levels','Every burning tile shows its level in a small box: 1 (yellow) is a surface fire, 2 (orange) is a high-intensity fire, and 3 (red) is a crown fire in the treetops, which needs a lot of fuel. After level 2 or 3 the stand starts again from zero. A surface fire already does that to black spruce, which has thin bark, but many pines and aspens survive it. Crown fires are cut 1 less by every card and crew.'],
  ['Ground crews','Ground crews never go straight onto the flames: station them on a tile without fire. They stay for good and march toward the fires they are ordered to fight. Every two decades they gain a rank: they march farther and cut deeper.'],
  ['It gets harder','The climate warms during the century: fire danger goes up in decade 4 and again in decade 8, and fires spread more easily. More people live at the forest edge from decade 5 and again from decade 8, so more fires start near homes. Bosses come back stronger too, and the last summer brings heat and drought together. Forest that never burned also holds more fuel, so what you do early decides how hard the later decades are.'],
  ['The nine years in between','You play one fire year per decade. The nine years after it pass by as a short timelapse: lightning burns some remote forest, and your crews and patrols stop the fires near them. In the last of those summers dry peat may catch fire. It then smoulders on under the snow and climbs out as a zombie fire in the spring you play. Rewetting peat makes that less likely.'],
  ['Rivers','Rivers run between the tiles, from lake to lake. A low fire cannot cross one. An intense or crown fire can throw embers over it, with or across the wind. A burnout next to a river never throws a spot fire, and for a crew the river is a way out.'],
  ['Beavers','Every region has a beaver colony on one of its rivers, and the card Bring Back Beavers adds another. A beaver pond cannot burn, and the 6 tiles around it catch fire half as easily because the ground is wet. Helicopters can fill their bucket there, but a water bomber needs a real lake. After 20 years the young beavers build one more pond nearby.'],
  ['Classroom mode','Five rounds instead of ten on a small map, with a question to discuss after every round. Give the class one code and everyone plays the same land.'],
  ['Playing again','Your first finished century opens climate level 1, which adds one rule. Score 700 or more on your highest level to open the next, up to level 8. Every landscape also has a code: enter it in the menu and you get the same land, weather and card offers as someone else.']
];

const CARDS = {
  patrol:{name:'Ground Patrol',cost:1,cat:'Detect',crew:1,c:'#4f8a6a',g:'patrol',target:'post',note:'ia',text:'Patrol this tile and the 6 around it. Puts out 1 new fire there per turn.',fact:'After lightning storms and on busy weekends, crews and rangers patrol to catch new fires while they are still tiny.'},
  crew:{name:'Ground Crew',cost:1,cat:'Suppress',crew:1,c:'#c0563a',g:'shovel',target:'crewpost',note:'lces',text:'Station on a tile without fire. Each turn it marches 1 tile toward the nearest fire and cuts it by 2 (crown fire by 1).',fact:'Crews dig fireguards down to bare mineral soil around a fire, and are often pre-positioned where fires are expected.',note:'crew'},
  bomber:{name:'Water Bomber',cost:2,cat:'Suppress',air:1,c:'#3b7fc4',g:'plane',target:'fire',aoe:'ring',text:'Put out a fire and cut the 6 tiles around it by 1. Costs 1 less near a lake.',note:'bomber'},
  retard:{name:'Retardant Drop',cost:1,cat:'Suppress',air:1,c:'#b23a3a',g:'drop',target:'land',aoe:'ring',note:'bomber',text:'This tile and its 6 neighbours rarely catch fire for 2 turns.',fact:'Long-term retardant is mostly fertiliser salts (ammonium phosphate) that slow burning [15].'},
  brk:{name:'Fuel Break',cost:1,cat:'Prevent',c:'#7a5a2b',g:'stripes',target:'unburned',aoe:'strip',note:'spot',text:'Clear a 2-tile strip (R rotates). Fire cannot burn it this decade. Lowers ecosystem health.',fact:'Bulldozers and crews clear strips down to mineral soil ahead of a fire.'},
  rx:{name:'Prescribed Burn',cost:1,cat:'Prevent',c:'#d9822b',g:'flame',target:'unburned',aoe:'match',text:'Burn the forest floor here and on matching neighbours: no crown fire there for 20 years. Safe at Low or Moderate danger.',note:'rxburn'},
  burnout:{name:'Burnout',cost:0,cat:'Prevent',c:'#d9822b',g:'flame',target:'nearfire',note:'spot',text:'Burn out a tile next to a fire, so the fire finds nothing left there. Small spot-fire risk.',fact:'Crews light burnouts from a road or river to starve an approaching fire.'},
  aspen:{name:'Plant Aspen',cost:1,cat:'Prevent',c:'#4f9a4a',g:'leaf',target:'young',text:'Turn regrowth, burned ground or a fuel break into young aspen.',note:'aspen'},
  peat:{name:'Rewet Peatland',cost:3,cat:'Prevent',c:'#4f8a8a',g:'wave',target:'peat',aoe:'peat',ex:1,text:'This peat and the peat around it cannot burn at all for 30 years. Then it has dried out and needs rewetting again.',note:'peat'},
  beaver:{name:'Bring Back Beavers',cost:2,cat:'Prevent',c:'#4f8a8a',g:'beaver',target:'stream',aoe:'ring',perm:1,note:'beaver',text:'Beavers dam a river or lakeside tile. The pond never burns, and the 6 tiles around it catch fire half as easily. For good.',fact:'In a park in Alberta, places with beavers held about 60% more open water during drought than before the beavers came back [32].'},
  edu:{name:'Community Education',cost:1,cat:'Community',c:'#c9a227',g:'people',target:'none',ex:1,text:'Remove human-caused fire starts this turn (not arson), and 1 fewer every turn until winter.',note:'human'},
  smart:{name:'FireSmart Homes',cost:1,cat:'Community',c:'#c9a227',g:'house',target:'town',perm:1,text:'For good: this community rarely catches fire, and fire there does half the damage.',note:'firesmart'},
  evac:{name:'Evacuation Plan',cost:1,cat:'Community',c:'#c9a227',g:'shield',target:'none',note:'smoke',text:'This turn, fire that reaches a community does no damage.',fact:'Alerts, clear routes and practised plans keep people safe when fire comes close.'},
  sprink:{name:'Sprinkler Line',cost:1,cat:'Community',c:'#3b7fc4',g:'drop2',target:'town',aoe:'ring',note:'firesmart',text:'Wet a community and its 6 neighbours until winter: they rarely catch fire.',fact:'Structure protection crews set up sprinklers around homes ahead of a fire.'},
  look:{name:'Fire Lookout',cost:1,cat:'Detect',c:'#6b6bb5',g:'eye',target:'tower',perm:1,note:'ia',text:'Build a lookout for good. Suppress and Prevent cards within 2 tiles of it cost 1 less.',fact:'Lookout towers, patrol planes and satellites spot fires while they are still tiny, so crews reach them sooner.'},
  superlook:{name:'Super Lookout',cost:1,cat:'Detect',c:'#6b6bb5',g:'eye',target:'lookout',perm:1,rare:1,note:'ia',text:'Upgrade a Fire Lookout: its discount reaches 4 tiles, and new fires there are half as likely.',fact:'A tall tower on high ground can watch a huge stretch of forest.'},
  aid:{name:'Mutual Aid',cost:1,cat:'Detect',c:'#6b6bb5',g:'cards',target:'none',text:'Draw 3 cards.',fact:'Canada\'s provinces share crews and aircraft through a national centre, CIFFC [16].'},
  brief:{name:'Emergency Funding',cost:0,cat:'Detect',c:'#6b6bb5',g:'bolt',target:'none',ex:1,text:'+3 budget this turn. Draw 1.',fact:'Big fire seasons often need money beyond the planned budget.'},
  // ---- Air attack ----
  heli:{name:'Helitack Bucket',cost:1,cat:'Suppress',air:1,c:'#3b7fc4',g:'heli',target:'fire',note:'heli',text:'Cut a fire by 1 and draw 1. Free within 3 km of a lake.',fact:'Helicopters with a bucket on a long line dip water from lakes and ponds right next to a fire.'},
  birddog:{name:'Bird Dog Plane',cost:0,cat:'Detect',air:1,c:'#3b7fc4',g:'plane',target:'none',ex:1,text:'Your next aircraft card this turn costs 0. Draw 1.',fact:'A small lead plane, the "bird dog", guides water bombers onto the right line.'},
  // ---- Crews ----
  hotshot:{name:'Hotshot Crew',cost:2,cat:'Suppress',crew:1,c:'#c0563a',g:'shovel',target:'crewpost',note:'ia',text:'Station on a tile without fire. Each turn it marches toward the nearest fire and cuts it by 3 (crown fire by 2).',fact:'Elite initial-attack crews are flown or driven to the hardest parts of a fire.'},
  handline:{name:'Hand Line',cost:0,cat:'Suppress',crew:1,c:'#c0563a',g:'shovel',target:'crewfire',text:'Cut a fire next to a stationed crew or patrol by 1. Draw 1.',fact:'A hand line is a fireguard dug with hand tools down to mineral soil.'},
  night:{name:'Night Shift',cost:1,cat:'Suppress',crew:1,c:'#c0563a',g:'night',target:'none',note:'night',text:'Every stationed crew marches and fights right now, and again when you end the turn.',fact:'Nights are usually cooler and more humid, which slows fires down [23].'},
  // ---- Fuel and burning ----
  burnboss:{name:'Burn Boss',cost:1,cat:'Plan',c:'#d9822b',g:'burnboss',target:'none',plan:1,note:'rxburn',text:'Plan: your Prescribed Burns, Ignition Drones and Burnouts also cut every fire they touch by 1.',fact:'A burn boss runs a planned burn: weather, crews, ignition and the order to stop.'},
  monitor:{name:'Managed Wildfire',cost:0,cat:'Prevent',c:'#d9822b',g:'monitor',target:'farfire',note:'mosaic',text:'Monitor a remote fire below crown level: it never becomes a crown fire. +1 budget, draw 1.',fact:'When nothing valuable is at immediate risk, agencies can choose a "modified response": limit the damage and let the fire do its ecological work [24].'},
  drone:{name:'Ignition Drone',cost:1,cat:'Prevent',c:'#d9822b',g:'flame',target:'unburned',note:'rxburn',text:'Burn the forest floor on 1 tile, with half the escape risk. Draw 1.',fact:'Drones that drop small ignition spheres let crews light burns precisely and safely.'},
  fuelmap:{name:'Fuel Survey',cost:0,cat:'Detect',c:'#7a5a2b',g:'stripes',target:'none',ex:1,text:'Your next Prevent card this turn costs 0. Draw 1.',fact:'Fuel maps show where dead wood and dense young conifers have built up.'},
  // ---- Intel and drawing ----
  coord:{name:'Coordinated Attack',cost:1,cat:'Suppress',c:'#6b6bb5',g:'coord',target:'none',text:'For every other card you played this turn, cut the most dangerous fire by 1.',fact:'Aircraft and ground crews work best together: the drop cools the fire so crews can reach its edge.'},
  sat:{name:'Satellite Hotspots',cost:1,cat:'Detect',c:'#6b6bb5',g:'sat',target:'none',text:'Draw 2. If any fire is burning, gain 1 budget.',fact:'Satellites detect the heat of new fires several times a day.'},
  dispatch:{name:'Dispatch Desk',cost:0,cat:'Detect',c:'#6b6bb5',g:'cards',target:'none',text:'Discard your hand, then draw that many cards plus 1.',fact:'Fire dispatchers juggle crews, aircraft and new fire reports all day.'},
  // ---- Community ----
  volunteer:{name:'Volunteer Firefighters',cost:1,cat:'Community',c:'#c9a227',g:'house',target:'none',note:'firesmart',text:'Cut every fire within 2 tiles of a community by 1.',fact:'Many small northern communities rely on volunteer fire departments.'},
  shelter:{name:'Clean-Air Shelters',cost:1,cat:'Plan',c:'#c9a227',g:'shield',target:'none',plan:1,note:'smoke',text:'Plan: smoke does no harm for the rest of this decade.',fact:'Clean-air shelters with filtered air protect people during long smoke events.'},
  workday:{name:'Community Workday',cost:1,cat:'Community',c:'#c9a227',g:'workday',target:'none',ex:1,note:'firesmart',text:'For each community with FireSmart homes or sprinklers: community health +4, and clear 1 fuel around it.',fact:'Neighbours raking needles, pruning low branches and hauling away brush together is one of the cheapest ways to protect homes.'},
  // ---- Plans: stay in play until winter ----
  foam:{name:'Foam Injection',cost:1,cat:'Plan',air:1,c:'#3b7fc4',g:'foam',target:'none',plan:1,note:'bomber',text:'Plan: water drops also cover the tile and its 6 neighbours in foam. For 2 turns foam works like retardant.',fact:'Foam makes water cling to fuel, soak in deeper and release slowly [25].'},
  airboss:{name:'Air Attack Officer',cost:2,cat:'Plan',air:1,c:'#3b7fc4',g:'plane',target:'none',plan:1,rare:1,note:'bomber',text:'Plan: aircraft cards cost 1 less for the rest of this decade.',fact:'An air attack officer circles above a fire and directs all the aircraft.'},
  shuttle:{name:'Scooper Shuttle',cost:1,cat:'Plan',air:1,c:'#3b7fc4',g:'wave',target:'none',plan:1,note:'bomber',text:'Plan: after each Water Bomber, add a free Second Scoop to your hand.',fact:'Scooper planes can refill on a nearby lake every few minutes and keep shuttling.'},
  scoop2:{name:'Second Scoop',cost:0,cat:'Suppress',air:1,c:'#3b7fc4',g:'plane',target:'fire',ex:1,token:1,note:'bomber',text:'Cut a fire by 1. Used up.'},
  camp:{name:'Fire Camp',cost:1,cat:'Plan',crew:1,c:'#c0563a',g:'shovel',target:'none',plan:1,text:'Plan: stationed crews cut fires by 1 more for the rest of this decade.',fact:'Fire camps feed, rest and supply crews so they can keep working for weeks.'},
  radio:{name:'Radio Network',cost:1,cat:'Detect',crew:1,c:'#4f8a6a',g:'radio',target:'tower',perm:1,note:'lces',text:'Build a radio tower for good. Within 15 tiles, crews always escape and patrols catch 2 fires a turn.',fact:'Good communications are the C in LCES [19].'},
  mosaic:{name:'Mosaic Planning',cost:1,cat:'Plan',c:'#4f9a4a',g:'leaf',target:'none',plan:1,note:'mosaic',text:'Plan: whenever you play a Prevent card on a tile, draw 1.',fact:'Planned burns and natural fires together make a patchwork of young and old forest.'},
  model:{name:'Forecast Model',cost:1,cat:'Plan',c:'#6b6bb5',g:'bolt',target:'none',plan:1,text:'Plan: draw 1 extra card every turn for the rest of this decade.',fact:'Fire behaviour models predict where a fire will run tomorrow.'},
  ics:{name:'Incident Command',cost:2,cat:'Plan',c:'#6b6bb5',g:'cards',target:'none',plan:1,rare:1,text:'Plan: every 3rd card you play in a turn gives 1 budget.',fact:'The incident command system lets many agencies work as one team.'},
  eplan:{name:'Emergency Plan',cost:2,cat:'Plan',c:'#c9a227',g:'shield',target:'none',plan:1,rare:1,text:'Plan: fire that reaches a community does half the damage for the rest of this decade.',fact:'Communities with practised emergency plans recover faster from fire.'}
};
// Winter training upgrades: the card costs 1 less (if it costs anything) AND gets stronger. Cards not listed draw 1 extra card.
const UPGRADES = {
  crew:'Trained: the crew starts Experienced (cuts 1 more and marches 2 tiles a turn).',
  hotshot:'Trained: the crew starts Veteran (cuts 2 more and marches 3 tiles a turn).',
  patrol:'Trained: catches 2 new fires per turn.',
  bomber:'Trained: the 6 tiles around it cool by 2, not 1.',
  rx:'Trained: safe up to High danger.',
  brk:'Trained: the break is 3 tiles long.',
  retard:'Trained: lasts 3 turns.',
  burnout:'Trained: no spot-fire risk.',
  evac:'Trained: smoke does no harm this turn either.',
  heli:'Trained: cuts 2.',
  handline:'Trained: cuts 1 more.',
  shelter:'Trained: community health +5.',
  coord:'Trained: counts as 2 extra cards.',
  workday:'Trained: +6 for each community, not 4.'
};
const UPGRADE_DEFAULT = 'Trained: also draws 1 card.';
// Combos: cards that are stronger when they work together on the map
const COMBOS = {
  burnout:'Combo: no spot-fire risk next to a fuel break, lake, river or burned ground.',
  rx:'Combo: next to a fuel break or lake, the escape risk is halved.',
  crew:'Combo: cuts 1 more on a tile with retardant.',
  hotshot:'Combo: cuts 1 more on a tile with retardant.',
  patrol:'Combo: in view of a lookout, catches 1 more fire per turn.',
  handline:'Combo: cuts 2 next to an Experienced or Veteran crew.',
  retard:'Combo: crews cut 1 more on retardant tiles.'
};
const CREW_RANKS = ['Rookie', 'Experienced', 'Veteran'];   // a stationed crew gains a rank for every two decades it serves
const START_DECK = ['bomber','rx','patrol','patrol','crew','crew'];   // a small, basic deck: more cards come quickly in the first years
const PRACTICE_DECK = ['crew','crew','crew','patrol','patrol','bomber','bomber','brk','rx','edu','evac'];
// Reward rarities: 3 cards are offered after every fire season
const COMMON = ['patrol','crew','bomber','retard','brk','rx','burnout','aspen','peat','edu','evac','sprink','heli','handline','drone','sat','volunteer','dispatch','monitor'];
const UNCOMMON = ['hotshot','birddog','fuelmap','beaver','smart','look','aid','brief','shelter','shuttle','camp','radio','mosaic','model','night','burnboss','foam','coord','workday'];
const RARE = ['superlook','airboss','ics','eplan'];
const POOL = COMMON.concat(UNCOMMON);
// The five strategies. A reward always offers at least one card that fits the strategy your deck leans to.
const STRATS = {
  air:{name:'Air attack',cards:['bomber','heli','retard','birddog','airboss','shuttle','foam']},
  crew:{name:'Ground crews',cards:['crew','hotshot','patrol','handline','camp','radio','night','retard']},
  burn:{name:'Good fire',cards:['rx','drone','burnout','brk','monitor','fuelmap','mosaic','burnboss','aspen','beaver']},
  intel:{name:'Intel',cards:['sat','aid','brief','dispatch','model','ics','coord','look','superlook']},
  community:{name:'Community',cards:['smart','sprink','edu','evac','volunteer','eplan','shelter','workday']}
};
// Cards whose rules work together (read both ways). Shown on reward cards as "Works with your ...".
const LINKS = {
  shuttle:['bomber'], foam:['bomber','heli','shuttle','crew','hotshot'], airboss:['bomber','heli','retard'], birddog:['bomber','heli','retard'],
  retard:['crew','hotshot','night'], camp:['crew','hotshot','night'], night:['crew','hotshot'], handline:['crew','hotshot','patrol'], radio:['crew','hotshot','patrol'],
  look:['patrol','superlook','crew','hotshot'], brk:['rx','burnout'], fuelmap:['rx','drone','brk','burnout','peat'], mosaic:['rx','drone','brk','burnout','aspen','monitor'],
  burnboss:['rx','drone','burnout'], coord:['sat','aid','brief','dispatch','heli','handline','birddog','monitor','model','fuelmap'], ics:['sat','aid','brief','dispatch','heli','handline','birddog','monitor','model','fuelmap'],
  workday:['smart','sprink'], burnout:['brk']
};
// The first card is chosen before the first fire season: one offer from each of three strategies
const FIRST_PICKS = { air:['heli','retard'], crew:['handline','crew'], burn:['drone','burnout'], intel:['sat'], community:['volunteer','sprink'] };
const SKIP_HEAL = 4;   // skipping a reward keeps the deck lean and gives community health a little boost

// Experts. All of them are fictional roles, not real people.
// text = what they bring, price = what it costs you. Every expert is offered once per run (see allyChoices in game.js).
const ALLIES = {
  lightres:{name:'Lightning Fire Researcher',role:'Fire & lightning scientist',
    text:'One fewer lightning strike each turn, and every strike is 25% less likely to start a fire.',price:'Field campaigns: 1 less budget every spring. Fewer natural fires also means less young forest.'},
  forecaster:{name:'Fire Weather Forecaster',role:'Meteorologist',text:'See tomorrow\'s weather. Draw 1 extra card at Very high or Extreme danger.',price:'Draw 1 fewer card in summer when danger is Low or Moderate.'},
  keeper:{name:'Indigenous Fire Steward',role:'Cultural burning',text:'Prescribed Burns cost 0 and are safe up to High danger. Every spring the community leads its own cultural burn on 3 tiles near homes. First Nations and Métis peoples have cared for land with fire for thousands of years, and many lead cultural burning today after colonial fire bans suppressed it for decades [17].',price:'The money goes to people on the land: Water Bombers cost 1 more.'},
  ialead:{name:'Initial Attack Leader',role:'Crew boss',text:'Your first Ground Crew each turn costs 0, and all crews are one rank more experienced.',price:'Crews always go after every fire. You can no longer order them to leave remote fires alone.'},
  peatsci:{name:'Peatland Ecologist',role:'Wetland scientist',text:'Peat burns half as easily, and far fewer peat fires smoulder on through the winter.',price:'Heavy machines stay off wet ground: Fuel Breaks cost 1 more.'},
  smartco:{name:'FireSmart Coordinator',role:'Community planner',text:'Fire in a community does 40% less damage.',price:'Spring is for home visits: draw 1 fewer card in spring.'},
  pilot:{name:'Superscooper Pilot',role:'Air attack',text:'Water Bombers cost 1 everywhere, with or without a lake.',price:'The money goes to aircraft: Ground Crews and Hotshot Crews cost 1 more.'},
  ecolog:{name:'Forest Ecologist',role:'Boreal researcher',text:'Ecosystem health +6 in every decade when 5 to 15% of the land burned. Aspen fires stay at low intensity, and Plant Aspen draws a card.',price:'Wants remote fires monitored: Suppress cards there cost another 1 more.'},
  remote:{name:'Remote-Sensing Analyst',role:'Satellite hotspot detection',text:'Draw 1 extra card every turn.',price:'Satellite time is dear in peak season: 1 less budget in midsummer.'},
  manager:{name:'Fire Centre Manager',role:'Operations',text:'+1 budget every turn.',price:'Strict procurement: you choose from 2 new cards, not 3.'},
  carbon:{name:'Carbon Scientist',role:'Soil and peat carbon',text:'Rewet Peatland costs 1 and lasts 60 years, not 30. You get a Rewet Peatland card now.',price:'Counts every tonne: Prescribed Burns, Ignition Drones and Burnouts cost 1 more.'},
  health:{name:'Public Health Officer',role:'Smoke and evacuation',text:'Smoke does half the harm. Evacuation Plans cost 0, and you get one now.',price:'Strict smoke rules: Prescribed Burns are only safe at Low danger.'}
};
