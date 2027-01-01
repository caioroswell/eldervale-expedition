// ============================================================================
// Eldervale Expedition — Offline-Ready Service Worker (Network-First + Cache)
// Online: fetches fresh updates & refreshes cache.
// Offline: serves the full game straight from local cache (zero Wi-Fi needed).
// ============================================================================
const CACHE_NAME = 'eldervale-cache-v0.7.63';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './assets/camp-clearing-bg.jpg',
  './assets/camp-monolith.png',
  './assets/camp-artificer.png',
  './assets/camp-apothecary.png',
  './assets/camp-kitchen.png',
  './assets/camp-garden.png',
  './assets/camp-contracts.png',
  './assets/monsters/ice_warrior.png',
  './assets/monsters/frost_spider.png',
  './assets/monsters/icefiend.png',
  './assets/monsters/thrower_troll.png',
  './assets/monsters/forgotten_warrior.png',
  './assets/monsters/gluttonous_behemoth.png',
  './assets/monsters/zombie.png',
  './assets/monsters/forgotten_ranger.png',
  './assets/monsters/forgotten_mage.png',
  './assets/monsters/giant_skeleton.png',
  './assets/monsters/shade.png',
  './assets/monsters/stomp.png',
  './assets/monsters/anim_book.png',
  './assets/monsters/merc_adventurer.png',
  './assets/monsters/pyrefiend.png',
  './assets/monsters/hobgoblin.png',
  './assets/monsters/hellhound.png',
  './assets/monsters/night_gazer.png',
  './assets/monsters/shadow_spider.png',
  './assets/monsters/brute.png',
  './assets/monsters/necromancer.png',
  './assets/monsters/flesh_spoiler.png',
  './assets/monsters/mystic_guard.png',
  './assets/monsters/cursebearer.png',
  './assets/monsters/lesser_demon.png',
  './assets/monsters/bloodveld.png',
  './assets/monsters/infernal_mage.png',
  './assets/monsters/soulgazer.png',
  './assets/monsters/reborn_mage.png',
  './assets/monsters/necrolord.png',
  './assets/monsters/edimmu.png',
  './assets/monsters/kalgerion.png',
  './assets/monsters/warped_gulega.png',
  './assets/monsters/frost_dragon.png',
  './assets/monsters/primal_guard.png',
  './assets/monsters/kalger.png',
  './assets/monsters/tokash.png',
  './assets/monsters/luminescent_icefiend.png',
  './assets/monsters/skeletal_horde.png',
  './assets/monsters/shadow_forger.png',
  './assets/monsters/yklagor.png',
  './assets/monsters/blink.png',
  './assets/items/heal_pot_1.png',
  './assets/items/heal_pot_2.png',
  './assets/items/heal_pot_t3.png',
  './assets/items/heal_pot_3.png',
  './assets/items/heal_pot_t5.png',
  './assets/items/heal_pot_4.png',
  './assets/items/heal_pot_t7.png',
  './assets/items/heal_pot_t8.png',
  './assets/items/pot_mana.png',
  './assets/items/pot_mana_2.png',
  './assets/items/pot_mana_3.png',
  './assets/items/pot_mana_4.png',
  './assets/items/pot_combat.png',
  './assets/items/pot_gatherer.png',
  './assets/items/pot_artisan.png',
  './assets/items/pot_rejuv.png',
  './assets/items/soul_heart.png',
  './assets/items/gem_shard.png',
  './assets/items/frost_shard.png',
  './assets/items/dungeon_core.png',
  './assets/items/occult_essence.png',
  './assets/items/warped_crystal.png',
  './assets/items/empty_vial.png',
  './assets/items/rune_essence.png',
  './assets/items/law_rune.png',
  './assets/items/ring_crit_t1.png',
  './assets/items/ring_crit_t2.png',
  './assets/items/ring_crit_t3.png',
  './assets/items/ring_wealth_t1.png',
  './assets/items/ring_wealth_t2.png',
  './assets/items/ring_wealth_t3.png',
  './assets/items/ring_gather_t1.png',
  './assets/items/ring_gather_t2.png',
  './assets/items/ring_gather_t3.png',
  './assets/items/ring_artisan_t1.png',
  './assets/items/ring_artisan_t2.png',
  './assets/items/ring_artisan_t3.png',
  './assets/items/ring_ward_t1.png',
  './assets/items/ring_ward_t2.png',
  './assets/items/ring_ward_t3.png',
  './assets/items/food_t1.png',
  './assets/items/food_t2.png',
  './assets/items/food_t3.png',
  './assets/items/food_t4.png',
  './assets/items/food_t5.png',
  './assets/items/food_t6.png',
  './assets/items/food_t7.png',
  './assets/items/food_t8.png',
  './assets/items/meal_t1.png',
  './assets/items/meal_t2.png',
  './assets/items/meal_t3.png',
  './assets/items/meal_t4.png',
  './assets/items/meal_t5.png',
  './assets/items/meal_t6.png',
  './assets/items/meal_t7.png',
  './assets/items/meal_t8.png',
  './src/balance.js',
  './src/data.js',
  './src/icons.js',
  './src/state.js',
  './src/generator.js',
  './src/puzzles.js',
  './src/combat.js',
  './src/dungeon.js',
  './src/audio.js',
  './src/ui.js',
  './src/main.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS.map((u) => new Request(u, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => cached || caches.match('./index.html'))
      )
  );
});
