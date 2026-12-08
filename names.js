/* Hoop Agent — nomi parodia. Tutto è caricatura: squadre, sponsor, star e personaggi famosi
   sono storpiati apposta. Rose basate sulla stagione 2025-26 (possono esserci scambi recenti mancanti). */
'use strict';

// [città, nome, sigla, popolarità del mercato 0-1, colore maglia, colore secondario]
const TEAMS = [
  ['Atlanta', 'Hocks', 'ATL', .5, '#c8102e', '#fdb927'],
  ['Boston', 'Celtrix', 'BOS', .8, '#007a33', '#ffffff'],
  ['Brooklyn', 'Nuts', 'BKN', .85, '#111111', '#ffffff'],
  ['Charlotte', 'Cornets', 'CHA', .3, '#00788c', '#1d1160'],
  ['Chicago', 'Bulli', 'CHI', .85, '#ce1141', '#000000'],
  ['Cleveland', 'Cavolieri', 'CLE', .3, '#6f263d', '#ffb81c'],
  ['Dallas', 'Mavericchi', 'DAL', .7, '#00538c', '#b8c4ca'],
  ['Denver', 'Nuggetti', 'DEN', .45, '#0e2240', '#fec524'],
  ['Detroit', 'Pistoni', 'DET', .4, '#c8102e', '#1d42ba'],
  ['Golden State', 'Worriers', 'GSW', .85, '#1d428a', '#ffc72c'],
  ['Houston', 'Rocchetti', 'HOU', .7, '#ce1141', '#c4ced4'],
  ['Indiana', 'Pacemaker', 'IND', .25, '#002d62', '#fdbb30'],
  ['Los Angeles', 'Zippers', 'LAC', .9, '#c8102e', '#1d428a'],
  ['Los Angeles', 'Fakers', 'LAL', 1, '#552583', '#fdb927'],
  ['Memphis', 'Grizzlini', 'MEM', .2, '#5d76a9', '#12173f'],
  ['Miami', 'Wheat', 'MIA', .75, '#98002e', '#f9a01b'],
  ['Milwaukee', 'Bucce', 'MIL', .2, '#00471b', '#eee1c6'],
  ['Minnesota', 'Timberwoofs', 'MIN', .3, '#0c2340', '#78be20'],
  ['New Orleans', 'Pelli-Cani', 'NOP', .25, '#0c2340', '#c8102e'],
  ['New York', 'Knickers', 'NYK', 1, '#006bb6', '#f58426'],
  ['Oklahoma City', 'Blunder', 'OKC', .2, '#007ac1', '#ef3b24'],
  ['Orlando', 'Tragic', 'ORL', .35, '#0077c0', '#c4ced4'],
  ['Philadelphia', '75ers', 'PHI', .7, '#006bb6', '#ed174c'],
  ['Phoenix', 'Sonni', 'PHX', .5, '#1d1160', '#e56020'],
  ['Portland', 'Trail Blazé', 'POR', .3, '#e03a3e', '#000000'],
  ['Sacramento', 'Kongs', 'SAC', .25, '#5a2d81', '#63727a'],
  ['San Antonio', 'Spuntini', 'SAS', .3, '#c4ced4', '#000000'],
  ['Toronto', 'Rapper', 'TOR', .6, '#ce1141', '#000000'],
  ['Utah', 'Jazzmine', 'UTA', .2, '#002b5c', '#f9a01b'],
  ['Washington', 'Lizards', 'WAS', .55, '#002b5c', '#e31837'],
];

// Sponsor storpiati
const BRANDS = ['Naik', 'Adidaz', 'Pumba', 'Under Armadio', 'Gatorado', 'Red Mucca', 'Coca-Colla', 'Pepsy',
  'McDonaldo', 'Burger Re', 'Mela Inc.', 'Samsong', 'PlaiStazione', 'Nintenda', 'Rolux', 'Gucchi', 'Teslo',
  'Spotifai', 'State Farma', 'Bitz by Dre', 'Ferrara', 'Barillo', 'Nutello', 'Lavazzo', 'Kappa Cereali'];

// Personaggi famosi storpiati (compaiono negli imprevisti e alcuni come giocatori "vip")
const CELEBS = ['Taylor Swiffer', 'Leo DiCaprino', 'Brad Pitbull', 'Keanu Leaves', 'Morgan Freezer', 'Elon Muskolo',
  'Snoop Dogsitter', 'Eros Ramazzotto', 'Billie Eyelash', 'Kanye Best', 'Dwayne "La Roccia" Johnsoni', 'Rihanna Banana',
  'Shakiro', 'Zendayana', 'Tom Cruiseship', 'Will Smithers', 'Bruno Marte', 'Ed Sheerin', 'Harry Stiles',
  'Kim Cardigashian', 'Mark Zuccherberg', 'Jeff Bazooka', 'Gianni Morandini', 'Lady Gaggia', 'Oprah Winfreddy',
  'Mr. Bestia', 'Lionel Messy', 'Cristiano Ronaldone', 'Chiara Ferragnoni', 'Drago'];

// Star della lega storpiate, nella loro squadra attuale. [nome, sigla squadra, ruolo, età, ovr, numero]
const STARS = [
  ['Troy Yo-Yo', 'ATL', 'PG', 27, 84, 11], ['Jarvis Jingle', 'ATL', 'SF', 24, 82, 1], ['Krisztof Pomodoris', 'ATL', 'C', 30, 81, 8],
  ['Jaylon Brodo', 'BOS', 'SG', 29, 87, 7], ['Jackson Tatami', 'BOS', 'SF', 27, 89, 0], ['Dorsey Wasabi', 'BOS', 'SG', 31, 80, 9],
  ['Marvin Portiere Jr.', 'BKN', 'SF', 27, 81, 17], ['Cal Tombola', 'BKN', 'SG', 24, 78, 24],
  ['LaMarco Bolla', 'CHA', 'PG', 24, 84, 1], ['Brendan Millefoglie', 'CHA', 'SF', 23, 80, 24],
  ['Jett Girandola', 'CHI', 'PG', 23, 80, 3], ['Corey Wurstel', 'CHI', 'SG', 25, 79, 0], ['Nemanja Vulcanovic', 'CHI', 'C', 35, 77, 9],
  ['Dawson Mitraglia', 'CLE', 'SG', 29, 88, 45], ['Dalton Gardenia', 'CLE', 'PG', 25, 82, 10], ['Ethan Mobilio', 'CLE', 'PF', 24, 86, 4],
  ['Antwan Divano', 'DAL', 'PF', 32, 88, 3], ['Kirby Ironico', 'DAL', 'PG', 33, 84, 11], ['Carter Fagiolo', 'DAL', 'SF', 19, 79, 32],
  ['Nenad Jogurtić', 'DEN', 'C', 30, 97, 15], ['Jerome Mortadella', 'DEN', 'PG', 28, 84, 27], ['Arlo Gorgonzola', 'DEN', 'PF', 30, 79, 32],
  ['Cody Cannolingham', 'DET', 'PG', 24, 88, 2], ['Jarell Durello', 'DET', 'C', 22, 79, 0],
  ['Stan Curcuma', 'GSW', 'PG', 37, 90, 30], ['Johnny Burro', 'GSW', 'SF', 36, 84, 10], ['Dayton Grappa', 'GSW', 'PF', 35, 77, 23],
  ['Kendall Duracell', 'HOU', 'SF', 37, 88, 7], ['Alparslan Shangai', 'HOU', 'C', 23, 85, 28], ['Amos Tamburo', 'HOU', 'SG', 22, 82, 1],
  ['Tyrone Hamburgon', 'IND', 'PG', 25, 85, 0], ['Prosper Sciampagna', 'IND', 'PF', 31, 83, 43],
  ['Kahili Leopardo', 'LAC', 'SF', 34, 87, 2], ['Jasper Harmonica', 'LAC', 'PG', 36, 85, 1],
  ['LeRoy Jambalaya', 'LAL', 'SF', 40, 88, 23], ['Lovro Dondolić', 'LAL', 'PG', 26, 94, 77], ['Ashton Ravanello', 'LAL', 'SG', 27, 81, 15],
  ['Jo Marmotta', 'MEM', 'PG', 26, 84, 12], ['Jordy Jukebox Jr.', 'MEM', 'PF', 26, 83, 13],
  ['Bram Abracadabra', 'MIA', 'C', 28, 83, 13], ['Tucker Hermes', 'MIA', 'SG', 25, 82, 14],
  ['Giorgos Antipastopoulos', 'MIL', 'PF', 30, 95, 34], ['Marlon Turbina', 'MIL', 'C', 29, 80, 3],
  ['Antoine Edamame', 'MIN', 'SG', 24, 91, 5], ['Junior Rondella', 'MIN', 'PF', 30, 81, 30], ['Remy Gobelin', 'MIN', 'C', 33, 80, 27],
  ['Ziggy Wurstelson', 'NOP', 'PF', 25, 83, 1], ['Trent Mirtillo III', 'NOP', 'SF', 25, 80, 25],
  ['Jaxon Bruschetta', 'NYK', 'PG', 29, 89, 11], ['Kurt-Antoine Tortellini', 'NYK', 'C', 29, 87, 32], ['Mikel Brioche', 'NYK', 'SF', 29, 81, 25], ['Obi Anonimo', 'NYK', 'SF', 28, 81, 8],
  ['Shay Gelato-Alessandrini', 'OKC', 'PG', 27, 97, 2], ['Jaden Wafer', 'OKC', 'SF', 24, 86, 8], ['Chad Hologram', 'OKC', 'C', 23, 84, 7],
  ['Paride Bancomat', 'ORL', 'PF', 22, 86, 5], ['Fritz Wagonner', 'ORL', 'SF', 24, 84, 22], ['Dempsey Banana', 'ORL', 'SG', 27, 81, 3],
  ['Jules Embuto', 'PHI', 'C', 31, 86, 21], ['Tyrell Maxibon', 'PHI', 'PG', 25, 86, 0], ['Pablo Gelsomino', 'PHI', 'SF', 35, 79, 8],
  ['Dylan Bookmaker', 'PHX', 'SG', 28, 87, 1], ['Jody Granita', 'PHX', 'SG', 23, 79, 4],
  ['Dominic Lollipop', 'POR', 'PG', 35, 82, 0], ['Dov Avocado', 'POR', 'SF', 24, 80, 8], ['Jude Hollywood', 'POR', 'PG', 35, 78, 5],
  ['Dovydas Saponis', 'SAC', 'C', 29, 84, 10], ['Zane LaVongole', 'SAC', 'SG', 30, 82, 8], ['DeMarco DeRisotto', 'SAC', 'SF', 36, 80, 10],
  ['Valentin Wembanana', 'SAS', 'C', 21, 93, 1], ['De\'Andre Furetto', 'SAS', 'PG', 27, 83, 4], ['Sheldon Castagna', 'SAS', 'SG', 21, 79, 5],
  ['Sonny Barnum', 'TOR', 'PF', 24, 85, 4], ['Bradley Ingranaggio', 'TOR', 'SF', 28, 81, 3],
  ['Lasse Marmellatanen', 'UTA', 'PF', 28, 83, 23],
  ['Clint McCanestro', 'WAS', 'SG', 34, 78, 3], ['Axel Sardina', 'WAS', 'C', 20, 76, 20],
];

// Giocatori "vip": personaggi famosi che, nel gioco, giocano a basket (prospetti e free agent iniziali)
const VIP_PLAYERS = ['Leo DiCaprino', 'Brad Pitbull', 'Keanu Leaves', 'Morgan Freezer', 'Snoop Dogsitter', 'Bruno Marte',
  'Harry Stiles', 'Ed Sheerin', 'Tom Cruiseship', 'Will Smithers', 'Eros Ramazzotto', 'Gianni Morandini'];

// Nomi cambiati: servono ad aggiornare i salvataggi vecchi
const RENAMED = {"Kareem Abdul-Jabbarr": "Kalim Abdul-Jojoba", "Karl Malonne": "Kirk Mascarpone", "Kobe Bryanto": "Kade Brillantina", "Dirk Novitzkij": "Dieter Novizio", "Wilt Chamberlano": "Walt Ciambella", "Carmelo Antonyo": "Camillo Antipasto", "Moses Malonne": "Mason Marshmallow", "Elvin Hayess": "Elroy Haystack", "Hakeem Olajuwonn": "Hassan Olandese", "Oscar Robertsonn": "Omar Robiola", "Tim Duncano": "Tad Dunkin", "Bill Russello": "Buddy Rasoio", "Robert Parishh": "Rupert Parmigiano", "Kevin Garnettt": "Keith Gargamella", "Dwight Hovard": "Duane Howitzer", "John Stocktonn": "Jeb Stockfish", "Jason Kiddo": "Jethro Ketchup", "Steve Nashh": "Silas Nocciola", "Mark Jacksonn": "Mort Jacuzzi", "Magic Jonson": "Merlin Jolly", "Vince Cartter": "Vito Cartolina", "Sam Jonesy": "Sid Jingles", "Tom Heinsohnn": "Toby Hennessy", "Scott Skilesi": "Spencer Skilift", "Jalen Jonsone": "Jarvis Jingle", "Kristaps Porzingisss": "Krisztof Pomodoris", "Nikola Vucevicc": "Nemanja Vulcanovic", "Donovan Mitchello": "Dawson Mitraglia", "Kyrie Irvingo": "Kirby Ironico", "Nikola Jokicc": "Nenad Jogurtić", "Jamal Murrei": "Jerome Mortadella", "Cade Cunningam": "Cody Cannolingham", "Jalen Durèn": "Jarell Durello", "Alperen Sengunn": "Alparslan Shangai", "Amen Tomson": "Amos Tamburo", "Tyrese Haliburtone": "Tyrone Hamburgon", "Pascal Siakamm": "Prosper Sciampagna", "James Ardèn": "Jasper Harmonica", "Ja Moranto": "Jo Marmotta", "Jaren Jacksoni Jr.": "Jordy Jukebox Jr.", "Bam Adebayoo": "Bram Abracadabra", "Myles Turnèr": "Marlon Turbina", "Anthony Edwardo": "Antoine Edamame", "Julius Randello": "Junior Rondella", "Zion Williamsone": "Ziggy Wurstelson", "Jalen Brunsone": "Jaxon Bruschetta", "OG Anunobyy": "Obi Anonimo", "Jalen Williamss": "Jaden Wafer", "Desmond Banee": "Dempsey Banana", "Joel Embè": "Jules Embuto", "Damian Lillardo": "Dominic Lollipop", "Deni Avdijaa": "Dov Avocado", "Domantas Sabbonis": "Dovydas Saponis", "Victor Wembanyamma": "Valentin Wembanana", "Scottie Barnesi": "Sonny Barnum", "Brandon Ingrammo": "Bradley Ingranaggio", "Lauri Markkanenn": "Lasse Marmellatanen", "CJ McCollo": "Clint McCanestro", "Alex Sarrr": "Axel Sardina", "Jayson Tatuum": "Jackson Tatami", "Austin Reavs": "Ashton Ravanello", "Allen Iversonn": "Archie Iceberg", "Dwyane Wadè": "Dixon Waterpolo", "Scottie Pippenn": "Sammy Pipistrello", "Paul Pierz": "Phil Pepperoni", "Snoop Doggo": "Snoop Dogsitter", "Mark Zuckerbergo": "Mark Zuccherberg", "Jeff Bezoss": "Jeff Bazooka", "Kim Kardashino": "Kim Cardigashian", "Drakko": "Drago", "Lady Gagà": "Lady Gaggia", "Trae Giovane": "Troy Yo-Yo", "Jalen Jumpson": "Jarvis Jingle", "Kristaps Porcinis": "Krisztof Pomodoris", "Jaylen Marrone": "Jaylon Brodo", "Jayson Tatuaggio": "Jackson Tatami", "Derrick Bianco": "Dorsey Wasabi", "Michael Porta Jr.": "Marvin Portiere Jr.", "Cam Tommaso": "Cal Tombola", "LaMelo Palla": "LaMarco Bolla", "Brandon Mugnaio": "Brendan Millefoglie", "Josh Giddy": "Jett Girandola", "Coby Bianchi": "Corey Wurstel", "Nikola Vuvuzelic": "Nemanja Vulcanovic", "Donovan Michelin": "Dawson Mitraglia", "Darius Ghirlanda": "Dalton Gardenia", "Evan Mobile": "Ethan Mobilio", "Anthonyn Deviss": "Antwan Divano", "Kyrie Eleison": "Kirby Ironico", "Cooper Bandiera": "Carter Fagiolo", "Nikola Jokerić": "Nenad Jogurtić", "Jamal Muraglia": "Jerome Mortadella", "Aaron Gordo": "Arlo Gorgonzola", "Cade Conigliam": "Cody Cannolingham", "Jalen Durevole": "Jarell Durello", "Steph Curri": "Stan Curcuma", "Jimmy Maggiordomo": "Johnny Burro", "Draymond Verde": "Dayton Grappa", "Kevin Durante": "Kendall Duracell", "Alperen Shotgun": "Alparslan Shangai", "Alleluia Thompson": "Amos Tamburo", "Tyrese Haliburger": "Tyrone Hamburgon", "Pascal Ciakam": "Prosper Sciampagna", "Kawhi Leonardo": "Kahili Leopardo", "James Barbarden": "Jasper Harmonica", "LeBonno James": "LeRoy Jambalaya", "Luka Dincic": "Lovro Dondolić", "Austin Ravioli": "Ashton Ravanello", "Ja Moretta": "Jo Marmotta", "Jaren Jackpot Jr.": "Jordy Jukebox Jr.", "Bam Adebabà": "Bram Abracadabra", "Tyler Eroe": "Tucker Hermes", "Giannis Antetokounmpasta": "Giorgos Antipastopoulos", "Myles Turnover": "Marlon Turbina", "Anthony Edwaffle": "Antoine Edamame", "Julius Randagio": "Junior Rondella", "Rudy Gobber": "Remy Gobelin", "Zion Willywonkson": "Ziggy Wurstelson", "Trey Murphy Terzo": "Trent Mirtillo III", "Jalen Brunchson": "Jaxon Bruschetta", "Karl-Anthony Towels": "Kurt-Antoine Tortellini", "Mikal Ponti": "Mikel Brioche", "OG Anonimo": "Obi Anonimo", "Shai Gilgeous-Alessandro": "Shay Gelato-Alessandrini", "Jalen Guglielmi": "Jaden Wafer", "Chet Holmgrin": "Chad Hologram", "Paolo Bancone": "Paride Bancomat", "Franz Vagone": "Fritz Wagonner", "Desmond Banane": "Dempsey Banana", "Joel Embidone": "Jules Embuto", "Tyrese Maxi": "Tyrell Maxibon", "Paul Giorgio": "Pablo Gelsomino", "Devin Bucher": "Dylan Bookmaker", "Jalen Verdi": "Jody Granita", "Damian Lardo": "Dominic Lollipop", "Deni Invidija": "Dov Avocado", "Jrue Vacanza": "Jude Hollywood", "Domantas Sabbionis": "Dovydas Saponis", "Zach LaVigna": "Zane LaVongole", "DeMar DeRosa": "DeMarco DeRisotto", "Victor Wembanyammamia": "Valentin Wembanana", "De'Aaron Volpe": "De'Andre Furetto", "Stephon Castello": "Sheldon Castagna", "Scottie Fienile": "Sonny Barnum", "Brandon Milligram": "Bradley Ingranaggio", "Lauri Mercatonen": "Lasse Marmellatanen", "CJ McColletto": "Clint McCanestro", "Alex Sarto": "Axel Sardina", "Kareem Abdul-Gabbiano": "Kalim Abdul-Jojoba", "Karl Melone": "Kirk Mascarpone", "Kobe Manzo": "Kade Brillantina", "Michael Giordano": "Mitch Jumbo", "Dirk Novità": "Dieter Novizio", "Wilt Ciambellano": "Walt Ciambella", "Shaquille O'Nil": "Sherman O'Nutella", "Caramello Anthony": "Camillo Antipasto", "Mosè Malone": "Mason Marshmallow", "Elvin Fieno": "Elroy Haystack", "Hakeem Olé-Juwon": "Hassan Olandese", "Oscar Sonnambulo": "Omar Robiola", "Tim Donut": "Tad Dunkin", "Bill Ruscello": "Buddy Rasoio", "Robert Parigi": "Rupert Parmigiano", "Kevin Granata": "Keith Gargamella", "Dwight Hovercraft": "Duane Howitzer", "John Stoccafisso": "Jeb Stockfish", "Jason Kidding": "Jethro Ketchup", "Steve Nachos": "Silas Nocciola", "Mark Jacuzzi": "Mort Jacuzzi", "Magic Johnsong": "Merlin Jolly", "Isiah Tommaso": "Isaac Tamarindo", "Vince Cartoon": "Vito Cartolina", "Sam Jeans": "Sid Jingles", "Tom Heineken": "Toby Hennessy", "Larry Uccello": "Lyle Beccaccia", "Scott Sciatore": "Spencer Skilift", "Allen Inverno": "Archie Iceberg", "Dwyane Guado": "Dixon Waterpolo", "Scottie Pipetta": "Sammy Pipistrello", "Paul Piercing": "Phil Pepperoni"};

// Europa: cinque campionati e la Coppa d'Europa. [codice, nome del campionato, nazione]
const EU_LEAGUES = [['ESP', 'Campionato spagnolo', 'ESP'], ['ITA', 'Campionato italiano', 'ITA'], ['FRA', 'Campionato francese', 'FRA'],
  ['TUR', 'Campionato turco', 'TUR'], ['GRC', 'Campionato greco', 'GRC']];
const EU_CUP = 'Coppa d\'Europa';
// Club europei storpiati: [campionato, città, nome, sigla, popolarità 0-1, colore maglia, colore secondario]
const EU_TEAMS = [
  ['ESP', 'Madrid', 'Real Madrigal', 'RMA', 1, '#4b2a8c', '#ffffff'], ['ESP', 'Barcellona', 'Barcollona', 'BAR', .95, '#a50044', '#004d98'],
  ['ESP', 'Vitoria', 'Biscottonia', 'BSK', .6, '#00205b', '#e4002b'], ['ESP', 'Valencia', 'Valencia Paellas', 'VAL', .6, '#f47920', '#111111'],
  ['ESP', 'Malaga', 'Unicassa Malaga', 'UNI', .55, '#008542', '#7a2a90'], ['ESP', 'Las Palmas', 'Gran Canarina', 'GCA', .4, '#ffd100', '#0055a5'],
  ['ESP', 'Badalona', 'Joventut Badaluna', 'JOV', .35, '#00843d', '#111111'], ['ESP', 'Tenerife', 'La Lacuna Tenerife', 'TEN', .4, '#ffcc00', '#111111'],
  ['ESP', 'Bilbao', 'Bilbau Basket', 'BIL', .35, '#111111', '#c8102e'], ['ESP', 'Manresa', 'Manrissa', 'MAN', .3, '#ef3340', '#111111'],
  ['ESP', 'Saragozza', 'Saragozza Basket', 'ZAR', .35, '#e30613', '#fcd116'], ['ESP', 'Girona', 'Bàsquet Girandola', 'GIR', .3, '#c8102e', '#ffffff'],
  ['ITA', 'Milano', 'Olimpia Milanese', 'OLM', .9, '#e30613', '#ffffff'], ['ITA', 'Bologna', 'Virtus Bolognese', 'VIR', .8, '#111111', '#ffffff'],
  ['ITA', 'Venezia', 'Disumana Reyer', 'REY', .55, '#8a1538', '#d4a017'], ['ITA', 'Brescia', 'Cugini Brescia', 'BRE', .45, '#002b5c', '#ffffff'],
  ['ITA', 'Tortona', 'Derthona Tortina', 'DER', .3, '#00529b', '#f9b000'], ['ITA', 'Trento', 'Aquilone Trento', 'TRE', .35, '#111111', '#d4af37'],
  ['ITA', 'Sassari', 'Dinamite Sassari', 'DSS', .35, '#00447c', '#ffffff'], ['ITA', 'Reggio Emilia', 'Reggiana Parmigiana', 'REG', .35, '#c8102e', '#ffffff'],
  ['ITA', 'Trieste', 'Bora Trieste', 'TRI', .4, '#c8102e', '#ffffff'], ['ITA', 'Napoli', 'Napoli Pizzaioli', 'NAP', .55, '#12a0d7', '#ffffff'],
  ['ITA', 'Treviso', 'Tiramisù Treviso', 'TVB', .4, '#003a70', '#ffffff'], ['ITA', 'Cantù', 'Canta Cantù', 'CTU', .35, '#002d72', '#ffffff'],
  ['FRA', 'Monaco', 'Monaco Roulette', 'MON', .85, '#c8102e', '#ffffff'], ['FRA', 'Lione', 'Asveleno Lione', 'ASV', .7, '#111111', '#00a651'],
  ['FRA', 'Parigi', 'Paris Baguette', 'PAR', .8, '#001f5b', '#e4002b'], ['FRA', 'Strasburgo', 'Sigaro Strasburgo', 'SIG', .45, '#00843d', '#ffffff'],
  ['FRA', 'Le Mans', 'Le Mans 24 Ore', 'LMS', .35, '#00a651', '#111111'], ['FRA', 'Cholet', 'Cholesterolo Basket', 'CHO', .3, '#00205b', '#ffffff'],
  ['FRA', 'Bourg-en-Bresse', 'JL Borgo-en-Brezza', 'JLB', .3, '#e30613', '#ffffff'], ['FRA', 'Nanterre', 'Nanaterre 92', 'NAN', .35, '#c8102e', '#00205b'],
  ['FRA', 'Limoges', 'Limoges Porcellana', 'LIM', .45, '#00843d', '#ffffff'], ['FRA', 'Digione', 'Dijon Senape', 'DIJ', .35, '#e30613', '#ffd100'],
  ['FRA', 'Pau', 'Élan Béarnaise', 'PAU', .35, '#00205b', '#ffd100'], ['FRA', 'Saint-Quentin', 'Saint-Quentin Tarantino', 'STQ', .25, '#d4001a', '#ffffff'],
  ['TUR', 'Istanbul', 'Fenerbabà', 'FEN', .95, '#002d72', '#fedd00'], ['TUR', 'Istanbul', 'Anadolu Efesto', 'EFS', .85, '#003da5', '#ffffff'],
  ['TUR', 'Istanbul', 'Galattasaray', 'GAL', .75, '#a90432', '#fdb912'], ['TUR', 'Istanbul', 'Besciamellaş', 'BJK', .7, '#111111', '#ffffff'],
  ['TUR', 'Ankara', 'Türk Telecomando', 'TTC', .5, '#0072ce', '#ffffff'], ['TUR', 'Bursa', 'Tofu Bursa', 'TOF', .4, '#0057b8', '#ffffff'],
  ['TUR', 'Bursa', 'Borsaspor', 'BUR', .4, '#00843d', '#ffffff'], ['TUR', 'Istanbul', 'Baccheşehir', 'BAH', .35, '#e30613', '#002d72'],
  ['TUR', 'Smirne', 'Izmir Kebab', 'IZM', .35, '#ff7f00', '#111111'], ['TUR', 'Aliağa', 'Aliağa Alighieri', 'ALI', .25, '#e30613', '#ffffff'],
  ['TUR', 'Trebisonda', 'Trabocchetto Trabzon', 'TRB', .35, '#7a1e3c', '#4fa8e0'], ['TUR', 'Istanbul', 'Darüşşafari', 'DAR', .3, '#ffd100', '#002d72'],
  ['GRC', 'Atene', 'Panettonaikos', 'PAN', .95, '#00843d', '#ffffff'], ['GRC', 'Pireo', 'Olympiakaos', 'OLY', .9, '#c8102e', '#ffffff'],
  ['GRC', 'Atene', 'AEK Ateneo', 'AEK', .65, '#ffd100', '#111111'], ['GRC', 'Salonicco', 'PAOK Salotto', 'PAO', .6, '#111111', '#ffffff'],
  ['GRC', 'Salonicco', 'Aristogatti Salonicco', 'ARI', .45, '#ffd100', '#111111'], ['GRC', 'Atene', 'Peristerici', 'PER', .4, '#00205b', '#ffd100'],
  ['GRC', 'Patrasso', 'Promettente Patrasso', 'PRO', .35, '#e30613', '#ffffff'], ['GRC', 'Rodi', 'Kolossal Rodi', 'KOL', .3, '#00205b', '#ffffff'],
  ['GRC', 'Lavrio', 'Lavrio Lavatrice', 'LAV', .25, '#0077c8', '#ffffff'], ['GRC', 'Atene', 'Maroussi Mousse', 'MAR', .3, '#ffd100', '#00843d'],
  ['GRC', 'Karditsa', 'Karditsa Cardio', 'KAR', .25, '#00a3e0', '#ffffff'], ['GRC', 'Atene', 'Paninios', 'PNI', .35, '#7a1e3c', '#ffffff'],
];
