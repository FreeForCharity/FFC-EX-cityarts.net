/*
 * City Arts & Lectures' own Lightspeed (Ecwid) shop, the same one the live site
 * shows. The pictures on the page stay until the shop has opened, and for
 * anyone whose browser blocks it.
 */
;(function () {
  'use strict'
  var box = document.querySelector('[data-shop]')
  if (!box) return
  var script = document.createElement('script')
  script.src = 'https://app.ecwid.com/script.js?' + box.dataset.shop + '&data_platform=code'
  script.charset = 'utf-8'
  script.setAttribute('data-cfasync', 'false')
  script.onload = function () {
    if (!window.xProductBrowser || !window.Ecwid) return
    box.hidden = false
    window.Ecwid.OnPageLoaded.add(function () {
      document.getElementById('shop-pictures').hidden = true
    })
    window.xProductBrowser(
      'categoriesPerRow=3',
      'views=grid(20,3) list(60) table(60)',
      'categoryView=grid',
      'searchView=list',
      'id=' + box.id
    )
  }
  document.body.appendChild(script)
})()
