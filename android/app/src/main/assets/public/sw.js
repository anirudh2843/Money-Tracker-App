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
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "8fbf2d57f29a52daa66ce514d845a33b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "c7a3d180cd49adcac778174b8fd7e65f"
  }, {
    "url": "pwa-192x192.png",
    "revision": "eb063e28b848391a1d3518fa73685223"
  }, {
    "url": "index.html",
    "revision": "7a2390ab19b869493435dfd2781dc890"
  }, {
    "url": "icon.svg",
    "revision": "087dc9949b8c5f8a3e3b9f60683e8f5d"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "1b1bba2e010a3e65f3ea55d60a3a623a"
  }, {
    "url": "assets/index-CYcCCNOl.css",
    "revision": null
  }, {
    "url": "assets/index-BXlqPPRb.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "1b1bba2e010a3e65f3ea55d60a3a623a"
  }, {
    "url": "icon.svg",
    "revision": "087dc9949b8c5f8a3e3b9f60683e8f5d"
  }, {
    "url": "pwa-192x192.png",
    "revision": "eb063e28b848391a1d3518fa73685223"
  }, {
    "url": "pwa-512x512.png",
    "revision": "c7a3d180cd49adcac778174b8fd7e65f"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "8fbf2d57f29a52daa66ce514d845a33b"
  }, {
    "url": "manifest.webmanifest",
    "revision": "ae82108398d432b712e8c4a6877aef6c"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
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

}));
