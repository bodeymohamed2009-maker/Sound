/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-b1bafff1'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "27420bba589df34cadfff6b1ad482af9"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d337c6d39f0a47472845b0e4676b985c"
  }, {
    "url": "pwa-192x192.png",
    "revision": "835da77d3d0fd0700c14af38637a5c9c"
  }, {
    "url": "index.html",
    "revision": "45097ec8b61155a798d3a76009f2fe5f"
  }, {
    "url": "icon.svg",
    "revision": "aa6b8d3cbe665cafe6b0002bf38fb355"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "4db9734d6a5ecc7b8f9a0aa54121a0a1"
  }, {
    "url": "404.html",
    "revision": "45097ec8b61155a798d3a76009f2fe5f"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/index-DdRTfQHb.css",
    "revision": null
  }, {
    "url": "assets/index-CPl8eRLH.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "4db9734d6a5ecc7b8f9a0aa54121a0a1"
  }, {
    "url": "icon.svg",
    "revision": "aa6b8d3cbe665cafe6b0002bf38fb355"
  }, {
    "url": "pwa-192x192.png",
    "revision": "835da77d3d0fd0700c14af38637a5c9c"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d337c6d39f0a47472845b0e4676b985c"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "27420bba589df34cadfff6b1ad482af9"
  }, {
    "url": "manifest.webmanifest",
    "revision": "284e49d3f5ab6a4734f7cbbb281560ac"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/(?:[a-c]\.tile\.openstreetmap\.org|[a-d]\.basemaps\.cartocdn\.com|server\.arcgisonline\.com)\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "egypt-map-tiles-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 600,
      maxAgeSeconds: 2592000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
