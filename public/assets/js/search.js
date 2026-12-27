/*
 * City Arts & Lectures, static copy: the search page.
 * Looks through search-index.json, which is made each time the site is built.
 */
;(function () {
  'use strict'
  var box = document.getElementById('s2')
  var count = document.getElementById('search-count')
  var results = document.getElementById('search-results')
  var asked = (new URLSearchParams(location.search).get('s') || '').trim()
  if (!asked) {
    box.focus()
    return
  }
  box.value = asked
  document.title = 'Search: ' + asked + ' | City Arts & Lectures'
  count.textContent = 'Searching…'

  function plain(text) {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u2018\u2019]/g, "'")
      .toLowerCase()
  }

  var terms = plain(asked).split(/\s+/)

  function score(entry) {
    var title = plain(entry.t)
    var text = plain(entry.x)
    var total = 0
    for (var i = 0; i < terms.length; i++) {
      if (title.indexOf(terms[i]) >= 0) total += 10
      else if (text.indexOf(terms[i]) >= 0) total += 1
      else return 0
    }
    return total
  }

  function part(text) {
    var at = Math.max(0, plain(text).indexOf(terms[0]) - 60)
    if (at) at = text.indexOf(' ', at) + 1
    var piece = text.slice(at, at + 200)
    var cut = at + 200 < text.length
    if (cut) piece = piece.slice(0, piece.lastIndexOf(' '))
    return (at ? '…' : '') + piece + (cut ? '…' : '')
  }

  function add(entry) {
    var item = document.createElement('div')
    item.className = 'result'
    var head = document.createElement('h3')
    var link = document.createElement('a')
    link.href = '../' + entry.u
    link.textContent = entry.t
    head.appendChild(link)
    item.appendChild(head)
    if (entry.d) {
      var date = document.createElement('p')
      date.className = 'date'
      date.textContent = entry.d
      item.appendChild(date)
    }
    var text = document.createElement('p')
    text.textContent = part(entry.x)
    item.appendChild(text)
    results.appendChild(item)
  }

  fetch('../search-index.json')
    .then(function (answer) {
      if (!answer.ok) throw new Error(answer.status)
      return answer.json()
    })
    .then(function (entries) {
      var found = entries
        .map(function (entry, i) {
          return { entry: entry, score: score(entry), i: i }
        })
        .filter(function (hit) {
          return hit.score
        })
        .sort(function (a, b) {
          return b.score - a.score || a.i - b.i
        })
      count.textContent = found.length
        ? found.length + (found.length === 1 ? ' result' : ' results') + ' for “' + asked + '”' + (found.length > 50 ? ', the first 50 shown' : '')
        : 'Nothing found for “' + asked + '”. Try a guest’s last name.'
      found.slice(0, 50).forEach(function (hit) {
        add(hit.entry)
      })
    })
    .catch(function () {
      count.textContent = 'Search could not load. Please try again.'
    })
})()
