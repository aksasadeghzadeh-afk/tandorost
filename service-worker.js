/* =========================================
   TANDOROST - Progressive Web App
   Service Worker
========================================= */

const CACHE_PREFIX = "tandorost-pwa-";
const CACHE_NAME = "tandorost-pwa-v1";

/* مسیر پایه برنامه؛ سازگار با GitHub Pages */
const APP_SCOPE = self.registration.scope;

const INDEX_URL = new URL("index.html", APP_SCOPE).href;
const MANIFEST_URL = new URL("manifest.json", APP_SCOPE).href;

/* فایل‌های اصلی و ضروری برنامه */
const CORE_FILES = [
  INDEX_URL,
  MANIFEST_URL
];

/* آیکون‌ها اختیاری هستند تا نبود آن‌ها نصب را متوقف نکند */
const OPTIONAL_FILES = [
  new URL("icon-192.png", APP_SCOPE).href,
  new URL("icon-512.png", APP_SCOPE).href
];


/* =========================================
   INSTALL
========================================= */

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      /* ذخیره فایل‌های ضروری */
      await cache.addAll(CORE_FILES);

      /* ذخیره آیکون‌ها در صورت موجود بودن */
      await Promise.all(
        OPTIONAL_FILES.map(async url => {
          try {
            await cache.add(url);
          } catch (error) {
            console.warn("Optional icon not available:", url);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});


/* =========================================
   ACTIVATE
   حذف Cache نسخه‌های قدیمی
========================================= */

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames.map(cacheName => {
          if (
            cacheName.startsWith(CACHE_PREFIX) &&
            cacheName !== CACHE_NAME
          ) {
            return caches.delete(cacheName);
          }
        })
      );

      await self.clients.claim();
    })()
  );
});


/* =========================================
   FETCH
========================================= */

self.addEventListener("fetch", event => {
  const request = event.request;

  /* فقط درخواست‌های GET */
  if (request.method !== "GET") return;

  const requestURL = new URL(request.url);

  /* فایل‌های خارجی وارد Cache نمی‌شوند */
  if (requestURL.origin !== self.location.origin) return;

  /* فقط فایل‌های داخل محدوده برنامه */
  if (!requestURL.href.startsWith(APP_SCOPE)) return;

  /* مدیریت درخواست‌های صفحه */
  if (request.mode === "navigate") {

    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response && response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(INDEX_URL, response.clone());
          }

          return response;

        } catch (error) {

          const cachedPage = await caches.match(INDEX_URL);

          if (cachedPage) {
            return cachedPage;
          }

          return new Response(
            "برنامه تندرست در حال حاضر آفلاین است. لطفاً پس از اتصال اینترنت دوباره تلاش کنید.",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            }
          );
        }
      })()
    );

    return;
  }


  /* مدیریت سایر فایل‌های محلی */
  event.respondWith(
    (async () => {

      const cachedResponse = await caches.match(request);

      if (cachedResponse) {
        return cachedResponse;
      }

      try {
        const response = await fetch(request);

        if (response && response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;

      } catch (error) {

        return new Response(
          "این فایل در حالت آفلاین در دسترس نیست.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8"
            }
          }
        );
      }
    })()
  );
});