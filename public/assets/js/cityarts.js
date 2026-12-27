/*
 * City Arts & Lectures, static copy.
 * Does what the WordPress theme's own script did on these pages: the menu, the
 * search box, the two slide shows and the "Never miss a show" bar. Based on the
 * City Arts 2023 theme by Ann Oyama (GPL).
 */
;(function ($) {
  'use strict'
  var root = document.documentElement
  root.className = root.className.replace('no-js', 'js')

  $(function () {
    var $header = $('#header')
    var $toggle = $('#menu-toggle')
    var small = window.matchMedia('(max-width: 1080px)')

    $toggle.on('click', function () {
      var open = $header.toggleClass('menu-open').hasClass('menu-open')
      $toggle.toggleClass('open', !open).attr({
        'aria-expanded': open,
        'aria-label': open ? 'close navigation' : 'open navigation',
      })
    })

    // Top items only open their list, as on the live site.
    $('#header-nav > li.nolink > a').on('click', function (e) {
      e.preventDefault()
      if (small.matches) {
        var $sub = $(this).next('.sub-menu').toggleClass('open')
        $(this).attr('aria-expanded', $sub.hasClass('open'))
      }
    })

    // The magnifying glass opens the search box in the header.
    $('.searchlink a').on('click', function (e) {
      e.preventDefault()
      var open = $('#searchform').toggleClass('show').hasClass('show')
      $('.searchlink').toggleClass('open', open)
      $(this).attr('aria-expanded', open)
      if (open) $('#s').trigger('focus')
    })

    // Links that leave the site from page text open in a new tab.
    $('.slide a, .content a, .content2 a').each(function () {
      if (/^https?:/i.test(this.getAttribute('href') || '') && this.host !== location.host) {
        $(this).attr({ target: '_blank', rel: 'noopener' })
      }
    })

    // A gift made from an event's page keeps the event's name, as on the live site.
    var event = new URLSearchParams(location.search).get('event')
    if (event && /^[\w-]+$/.test(event)) {
      $('#live-donate').attr('href', function (i, href) {
        return href + '?event=' + event + '&qty=1'
      })
    }

    // The contact form writes an email in the visitor's own email app.
    $('.mail-form').on('submit', function (e) {
      e.preventDefault()
      var name = $.trim($('#c-name').val())
      var text = $('#c-message').val() + (name ? '\r\n\r\n' + name : '')
      location.href =
        $(this).attr('action') +
        '?subject=' +
        encodeURIComponent('Message from the website' + (name ? ' from ' + name : '')) +
        '&body=' +
        encodeURIComponent(text)
    })

    // The membership form is only for printing.
    $('#member-form').on('submit', function (e) {
      e.preventDefault()
      window.print()
    })

    // "Never miss a show" bar. Where it is only a link to the Donations page, leave it one.
    $('#donate-bar h2:not(.plain)').on('click', function (e) {
      e.preventDefault()
      $('body').removeClass('bannerClosed')
    })
    $('#donate-close').on('click', function (e) {
      e.preventDefault()
      $('body').addClass('bannerClosed')
    })

    // Escape closes whatever is open.
    $(document).on('keydown', function (e) {
      if (e.key !== 'Escape') return
      if ($('#searchform').hasClass('show'))
        $('.searchlink a').first().trigger('click').trigger('focus')
      if ($header.hasClass('menu-open')) $toggle.trigger('click').trigger('focus')
      $('body').addClass('bannerClosed')
    })

    // The slide show makes each slide a stop for the Tab key on top of the links in it.
    var tidy = function () {
      $('.slick-slide[tabindex="0"]').removeAttr('tabindex')
    }
    $('.hero-carousel, .events-carousel').on('init afterChange', function () {
      setTimeout(tidy, 0)
    })

    if ($('.hero-carousel .slide').length > 1) {
      var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      $('.hero-carousel').slick({ autoplay: !still, autoplaySpeed: 4000, dots: true })
    }
    var $events = $('.events-carousel')
    if ($events.length) {
      var narrow = window.matchMedia('(max-width: 980px)')
      var arrange = function () {
        var on = $events.hasClass('slick-initialized')
        if (narrow.matches && on) $events.slick('unslick')
        else if (!narrow.matches && !on) {
          $events.slick({
            dots: false,
            infinite: false,
            speed: 300,
            slidesToShow: 5,
            slidesToScroll: 5,
          })
        }
      }
      narrow.addEventListener('change', arrange)
      arrange()
    }
  })
})(window.jQuery)
