const art = name => `./referensi-banyak/gambar/${name}`;

export const worlds = {
  p3: { n: 3, name: 'Reload', freq: '03.00', place: 'PORT ISLAND', device: 'Makoto’s MP3', tag: 'DARK HOUR', line: 'Selepas tengah malam, Port Island masih terjaga.', card: art('persona3-2.jpg'), scene: art('persona3-reload-layar-judul-kelas-biru.png'), position: '73% center' },
  p4: { n: 4, name: 'Revival', freq: '04.00', place: 'INABA', device: 'Midnight Channel', tag: 'MIDNIGHT CHANNEL', line: 'Putar kenop TV dan tangkap siaran dari Inaba.', card: art('persona4-ui-1.png'), scene: art('persona4-revival-layar-judul-kelas-kuning.png'), position: '23% center' },
  p5: { n: 5, name: 'Royal', freq: '05.00', place: 'SHIBUYA', device: 'Phantom Cassette', tag: 'PHANTOM FREQUENCY', line: 'Siaran bajakan para Phantom Thieves dari Shibuya.', card: art('persona5-1.jpg'), scene: art('persona5-layar-judul-stasiun-merah.png'), position: '20% center' },
};

export const watch = id => `https://www.youtube.com/watch?v=${id}`;
export const moods = ['Energik', 'Santai', 'Melankolis'];
const p3vocals = 'Azumi Takahashi, Lotus Juice & ATLUS Sound Team';
const p3album = 'Persona 3 Reload OST';
const p4vocals = 'Shihoko Hirata';
const p5vocals = 'Lyn & ATLUS Sound Team';
const p5album = 'Persona 5 OST';

// Original seed IDs from lagu-resmi.json. Topic tracks are licensed NexTone art tracks.
export const tracks = [
  ['p3','hWhgrA2dhrk','Full Moon Full Life',p3vocals,p3album,'Energik',113,'Azumi Takahashi – Topic'],
  ['p3','Q6q6pDC6Mas','Mass Destruction -Reload-',p3vocals,p3album,'Energik',120,'Lotus Juice – Topic'],
  ['p3','j9Sn1nFGQQ8','Color Your Night',p3vocals,p3album,'Santai',94,'Lotus Juice – Topic'],
  ['p3','H5Qtu8fCycE','Memories of You -Reload-','Azumi Takahashi & ATLUS Sound Team',p3album,'Melankolis',108,'Azumi Takahashi – Topic'],
  ['p4','GFv_HZ2ia7o','Reach Out To The Truth -Revival-','Shiori Sasaki & ATLUS Sound Team','Persona 4 Revival','Energik',128,'ATLUS GAME MUSIC'],
  ['p4','YfP1gGsfIjk','Your Affection',p4vocals,'Persona 4 OST','Santai',115,'Shihoko Hirata – Topic'],
  ['p4','tTu-Uhlu4RU','Signs of Love',p4vocals,'Persona 4 OST','Melankolis',102,'Shihoko Hirata – Topic'],
  ['p4','4oOy0zFIvtY','Time To Make History',p4vocals,'Persona 4 Golden OST','Energik',126,'Shihoko Hirata – Topic'],
  ['p5','ZNGqBDRJgvo','Last Surprise',p5vocals,p5album,'Energik',118,'Lyn – Topic'],
  ['p5','2AWc3DRmj1U','Life Will Change',p5vocals,'ATLUS BRAND35th ALL TIME BEST','Energik',132,'Lyn – Topic'],
  ['p5','woz5qvDdMRM','Beneath the Mask',p5vocals,p5album,'Santai',85,'Lyn – Topic'],
  ['p5','lvuHvXsZPrk','Rivers in the Desert',p5vocals,p5album,'Energik',128,'Lyn – Topic'],
].map(([world,id,title,artist,album,mood,bpm,source]) => ({world,id,title,artist,album,mood,bpm,source}));

export const byId = Object.fromEntries(tracks.map(t => [t.id,t]));