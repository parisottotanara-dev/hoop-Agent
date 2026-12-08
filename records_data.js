/* Hoop Agent — record reali della NBA (fino alla stagione 2024-25), con i nomi storpiati del gioco.
   I valori sono quelli reali, arrotondati dove serve. */
'use strict';

// Record di una singola partita e di una stagione
const REAL_RECORDS = {
  game: {
    pts: { v: 100, name: 'Walt Ciambella', team: 'PHW', season: '1961-62' },
    reb: { v: 55, name: 'Walt Ciambella', team: 'PHW', season: '1960-61' },
    ast: { v: 30, name: 'Spencer Skilift', team: 'ORL', season: '1990-91' },
  },
  season: {
    ppg: { v: 50.4, name: 'Walt Ciambella', team: 'PHW', season: '1961-62' },
    rpg: { v: 27.2, name: 'Walt Ciambella', team: 'PHW', season: '1960-61' },
    apg: { v: 14.5, name: 'Jeb Stockfish', team: 'UTA', season: '1989-90' },
  },
};

// Leggende ritirate: i loro numeri in carriera restano nelle classifiche di sempre
const REAL_LEGENDS = [
  { name: 'Kalim Abdul-Jojoba', until: '1989', pts: 38387, reb: 17440, ast: 5660, gp: 1560, titles: 6, mvp: 6, allstar: 19 },
  { name: 'Kirk Mascarpone', until: '2004', pts: 36928, reb: 14968, ast: 5248, gp: 1476, titles: 0, mvp: 2, allstar: 14 },
  { name: 'Kade Brillantina', until: '2016', pts: 33643, reb: 7047, ast: 6306, gp: 1346, titles: 5, mvp: 1, allstar: 18 },
  { name: 'Mitch Jumbo', until: '2003', pts: 32292, reb: 6672, ast: 5633, gp: 1072, titles: 6, mvp: 5, allstar: 14 },
  { name: 'Dieter Novizio', until: '2019', pts: 31560, reb: 11489, ast: 3651, gp: 1522, titles: 1, mvp: 1, allstar: 14 },
  { name: 'Walt Ciambella', until: '1973', pts: 31419, reb: 23924, ast: 4643, gp: 1045, titles: 2, mvp: 4, allstar: 13 },
  { name: 'Sherman O\'Nutella', until: '2011', pts: 28596, reb: 13099, ast: 3026, gp: 1207, titles: 4, mvp: 1, allstar: 15 },
  { name: 'Camillo Antipasto', until: '2022', pts: 28289, reb: 7808, ast: 2785, gp: 1260, titles: 0, mvp: 0, allstar: 10 },
  { name: 'Mason Marshmallow', until: '1995', pts: 27409, reb: 16212, ast: 1796, gp: 1329, titles: 1, mvp: 3, allstar: 12 },
  { name: 'Elroy Haystack', until: '1984', pts: 27313, reb: 16279, ast: 2398, gp: 1303, titles: 1, mvp: 0, allstar: 12 },
  { name: 'Hassan Olandese', until: '2002', pts: 26946, reb: 13748, ast: 3058, gp: 1238, titles: 2, mvp: 1, allstar: 12 },
  { name: 'Omar Robiola', until: '1974', pts: 26710, reb: 7804, ast: 9887, gp: 1040, titles: 1, mvp: 1, allstar: 12 },
  { name: 'Tad Dunkin', until: '2016', pts: 26496, reb: 15091, ast: 4225, gp: 1392, titles: 5, mvp: 2, allstar: 15 },
  { name: 'Buddy Rasoio', until: '1969', pts: 14522, reb: 21620, ast: 4100, gp: 963, titles: 11, mvp: 5, allstar: 12 },
  { name: 'Rupert Parmigiano', until: '1997', pts: 23334, reb: 14715, ast: 2180, gp: 1611, titles: 4, mvp: 0, allstar: 9 },
  { name: 'Keith Gargamella', until: '2016', pts: 26071, reb: 14662, ast: 5445, gp: 1462, titles: 1, mvp: 1, allstar: 15 },
  { name: 'Duane Howitzer', until: '2022', pts: 19485, reb: 14627, ast: 1937, gp: 1242, titles: 1, mvp: 0, allstar: 8 },
  { name: 'Jeb Stockfish', until: '2003', pts: 19711, reb: 4051, ast: 15806, gp: 1504, titles: 0, mvp: 0, allstar: 10 },
  { name: 'Jethro Ketchup', until: '2013', pts: 17529, reb: 8725, ast: 12091, gp: 1391, titles: 1, mvp: 0, allstar: 10 },
  { name: 'Silas Nocciola', until: '2014', pts: 17387, reb: 3642, ast: 10335, gp: 1217, titles: 0, mvp: 2, allstar: 8 },
  { name: 'Mort Jacuzzi', until: '2004', pts: 9369, reb: 3906, ast: 10334, gp: 1296, titles: 0, mvp: 0, allstar: 1 },
  { name: 'Merlin Jolly', until: '1996', pts: 17707, reb: 6559, ast: 10141, gp: 906, titles: 5, mvp: 3, allstar: 12 },
  { name: 'Isaac Tamarindo', until: '1994', pts: 18822, reb: 3478, ast: 9061, gp: 979, titles: 2, mvp: 0, allstar: 12 },
  { name: 'Vito Cartolina', until: '2020', pts: 25728, reb: 5403, ast: 3326, gp: 1541, titles: 0, mvp: 0, allstar: 8 },
  { name: 'Sid Jingles', until: '1969', pts: 15411, reb: 4305, ast: 2209, gp: 871, titles: 10, mvp: 0, allstar: 5 },
  { name: 'Toby Hennessy', until: '1965', pts: 12194, reb: 5749, ast: 1318, gp: 654, titles: 8, mvp: 0, allstar: 6 },
  { name: 'Lyle Beccaccia', until: '1992', pts: 21791, reb: 8974, ast: 5695, gp: 897, titles: 3, mvp: 3, allstar: 12 },
];

// Star ancora in attività: numeri reali (approssimati) per LeRoy Jambalaya e Kendall Duracell, stime per le altre (calcolate dal gioco)
const REAL_ACTIVE = {
  'LeRoy Jambalaya': { pts: 42184, reb: 11580, ast: 11584, gp: 1562, titles: 4, mvp: 4, allstar: 21 },
  'Kendall Duracell': { pts: 30571, reb: 7900, ast: 4700, gp: 1123, titles: 2, mvp: 1, allstar: 15 }, 'Stan Curcuma': { titles: 4, mvp: 2, allstar: 11 },
  'Jasper Harmonica': { mvp: 1, allstar: 10 }, 'Giorgos Antipastopoulos': { titles: 1, mvp: 2, allstar: 9 },
  'Nenad Jogurtić': { titles: 1, mvp: 3, allstar: 7 }, 'Jules Embuto': { mvp: 1, allstar: 7 },
  'Shay Gelato-Alessandrini': { mvp: 1, allstar: 3 }, 'Kahili Leopardo': { titles: 2, allstar: 6 },
  'Antwan Divano': { titles: 1, allstar: 10 }, 'Jackson Tatami': { titles: 1, allstar: 6 }, 'Jaylon Brodo': { titles: 1, allstar: 4 },
  'Dayton Grappa': { titles: 4, allstar: 4 }, 'Jude Hollywood': { titles: 2, allstar: 2 }, 'Johnny Burro': { allstar: 6 },
  'Pablo Gelsomino': { allstar: 9 }, 'Dominic Lollipop': { allstar: 9 }, 'Kirby Ironico': { titles: 1, allstar: 9 },
  'DeMarco DeRisotto': { allstar: 6 }, 'Dawson Mitraglia': { allstar: 6 }, 'Dylan Bookmaker': { allstar: 4 }, 'Kurt-Antoine Tortellini': { allstar: 5 },
  'Jerome Mortadella': { titles: 1 }, 'Arlo Gorgonzola': { titles: 1 }, 'Troy Yo-Yo': { allstar: 4 }, 'Remy Gobelin': { allstar: 3 },
  'Bram Abracadabra': { allstar: 3 }, 'Dovydas Saponis': { allstar: 3 }, 'Jaxon Bruschetta': { allstar: 2 }, 'Antoine Edamame': { allstar: 3 },
};
