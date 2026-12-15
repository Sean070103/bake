'use client'

import { useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, Menu as MenuIcon, Plus, ShoppingBag, X } from 'lucide-react'
import { BoxBuilder } from '@/components/box-builder'
import { CartProvider, useCart } from '@/components/cart-context'
import { CartDrawer } from '@/components/cart-drawer'
import { EditorialCarousel } from '@/components/editorial-carousel'
import { OrderTracker } from '@/components/order-tracker'
import { BITE_TREATS, type BoxSize, type CookieBundleTier, PRODUCTS } from '@/lib/bakery'

export default function Page() {
  return (
    <CartProvider>
      <Storefront />
      <CartDrawer />
    </CartProvider>
  )
}

function Storefront() {
  const { totalItemsCount, setCartOpen, addSoloCookieToCart, addBiteTub } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const [presetRequest, setPresetRequest] = useState<{
    tier: CookieBundleTier
    size: BoxSize
    nonce: number
  } | null>(null)
  const [addCookieRequest, setAddCookieRequest] = useState<{
    name: string
    nonce: number
  } | null>(null)
  const [addBiteRequest, setAddBiteRequest] = useState<{
    id: string
    nonce: number
  } | null>(null)
  const closeMenu = () => setMenuOpen(false)

  function selectBundlePreset(tier: CookieBundleTier, size: BoxSize) {
    setPresetRequest({ tier, size, nonce: Date.now() })
    document.getElementById('box-builder')?.scrollIntoView({ behavior: 'smooth' })
  }

  function addCookieFromMenu(name: string) {
    setAddCookieRequest({ name, nonce: Date.now() })
    document.getElementById('box-builder')?.scrollIntoView({ behavior: 'smooth' })
  }

  function addBiteFromMenu(id: string) {
    addBiteTub(id, false, 1)
  }

  return (
    <main>
      <div className="announcement">Small-batch bakes, made with love. <span>Taking orders for the week</span></div>
      <header className="site-header">
        <a href="#home" className="wordmark" aria-label="Soft Bakes by Siestine home">
          <span>Soft Bakes</span><small>BY SIESTINE</small>
        </a>
        <div className="mobile-header-actions">
          <button
            type="button"
            className="nav-cart-btn is-mobile"
            aria-label={`Open cart (${totalItemsCount} items)`}
            onClick={() => {
              closeMenu()
              setCartOpen(true)
            }}
          >
            <ShoppingBag aria-hidden="true" />
            <span>Cart</span>
            {totalItemsCount > 0 && <span className="nav-cart-count">{totalItemsCount}</span>}
          </button>
          <button className="menu-toggle" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X /> : <MenuIcon />}
          </button>
        </div>
        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          <div className="nav-links-group">
            <a href="#treats" onClick={closeMenu}>The treats</a>
            <a href="#bundles" onClick={closeMenu}>Bundles</a>
            <a href="#box-builder" onClick={closeMenu}>Build a box</a>
            <a href="#kitchen" onClick={closeMenu}>Gazette</a>
            <a href="#track-order" onClick={closeMenu}>Track order</a>
          </div>
          <div className="nav-actions-group">
            <button
              type="button"
              className="nav-cart-btn"
              aria-label={`Open cart (${totalItemsCount} items)`}
              onClick={() => {
                closeMenu()
                setCartOpen(true)
              }}
            >
              <ShoppingBag aria-hidden="true" />
              <span>Cart</span>
              {totalItemsCount > 0 && <span className="nav-cart-count">{totalItemsCount}</span>}
            </button>
            <a className="nav-order" href="#box-builder" onClick={closeMenu}>Let&apos;s order <ArrowUpRight aria-hidden="true" /></a>
          </div>
        </nav>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> A little bakery, a lot of love</p>
          <h1>A little sweetness<br />in <em>every bite.</em></h1>
          <p className="hero-description">Freshly handcrafted baked goodies, made with love and a little sweetness to brighten your day.</p>
          <div className="hero-actions">
            <a className="button button-dark" href="#treats">Explore our treats <ArrowDown aria-hidden="true" /></a>
            <a className="text-link" href="#box-builder">Build a cookie box <ArrowRight aria-hidden="true" /></a>
          </div>
          <div className="hero-note"><span className="handwritten">Baked with love, always</span><span className="note-line" />Small batches · Big comfort</div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo-wrap">
            <img className="hero-photo" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-VbVJpV9B5Zh7zt6zZJCg9DgGJtIa7J.png" alt="Freshly scooped chocolate chip cookie dough ready for baking" />
            <div className="photo-caption"><span>Made for the</span><strong>little moments.</strong></div>
          </div>
          <span className="hero-stamp" aria-hidden="true"><span>FRESHLY</span><b>BAKED</b><span>WITH CARE</span></span>
        </div>
        <div className="hero-bottom"><span>HANDCRAFTED IN SMALL BATCHES</span><span>SCROLL A LITTLE <ArrowDown aria-hidden="true" /></span></div>
      </section>

      <section className="intro section-pad" id="story">
        <div className="section-kicker"><span>01</span> A note from our kitchen</div>
        <div className="intro-content">
          <img className="intro-photo" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-fuuSJsCprs3Pl82MndCEDEaX5xL2mN.png" alt="Two sisters as children, pictured on a kitchen note about the shared dream behind Soft Bakes." loading="lazy" />
        </div>
        <div className="values-row"><span>Thoughtfully made</span><span>Freshly baked</span><span>Happily shared</span></div>
      </section>

      <section className="treats section-pad" id="treats">
        <div className="section-heading"><div><div className="section-kicker"><span>02</span> The good stuff</div><h2>Meet your new<br /><em>favorite treat.</em></h2></div><p>Little batches of cookie joy, mixed, scooped, and baked with a whole lot of care.</p></div>
        <div className="product-grid">
          {PRODUCTS.map((product, index) => (
            <article className="product-card" key={product.name}>
              <a
                href="#box-builder"
                className="product-image-link"
                aria-label={`Add ${product.name} to a box`}
                onClick={(e) => {
                  e.preventDefault()
                  addCookieFromMenu(product.name)
                }}
              >
                <div className="product-image"><img src={product.image} alt={product.alt} loading="lazy" /><span className="product-index">0{index + 1}</span><span className="product-arrow"><Plus aria-hidden="true" /></span></div>
              </a>
              <div className="product-meta"><span>{product.label}</span><span>{product.priceLabel} / pc</span></div>
              <h3>{product.name}</h3><p>{product.note}</p>
              <div className="product-card-actions">
                <button
                  type="button"
                  className="product-action-btn is-primary"
                  onClick={() => addSoloCookieToCart(product.name)}
                >
                  <Plus aria-hidden="true" /> Add to cart
                </button>
                <button
                  type="button"
                  className="product-action-btn"
                  onClick={() => addCookieFromMenu(product.name)}
                >
                  Add to box
                </button>
              </div>
            </article>
          ))}
        </div>

        <div className="bites-submenu">
          <div className="bites-submenu-head">
            <div>
              <h3>Snackable Bite Cups</h3>
              <p>Rich, shareable brownie &amp; matcha bite tubs — baked fresh in 16-bite tubs.</p>
            </div>
            <span className="bites-xmas-pill">
              Christmas gift tubs available! Add a Christmas tag for only ₱2.00
            </span>
          </div>
          <div className="product-grid bites-grid">
            {BITE_TREATS.map((bite, index) => (
              <article className="product-card bite-card" key={bite.id}>
                <button
                  type="button"
                  className="product-image-link"
                  aria-label={`Add ${bite.name} tub to cart`}
                  onClick={() => addBiteFromMenu(bite.id)}
                >
                  <div className="product-image">
                    <img src={bite.image} alt={bite.alt} loading="lazy" />
                    <span className="product-index">0{PRODUCTS.length + index + 1}</span>
                    <span className="product-arrow"><Plus aria-hidden="true" /></span>
                  </div>
                </button>
                <div className="product-meta">
                  <span>{bite.label} · {bite.countLabel}</span>
                  <span>{bite.priceLabel}</span>
                </div>
                <h3>{bite.name}</h3>
                <p>{bite.note}</p>
                <div className="product-card-actions">
                  <button
                    type="button"
                    className="product-action-btn is-primary"
                    onClick={() => addBiteTub(bite.id, false, 1)}
                  >
                    <Plus aria-hidden="true" /> Add tub to cart
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <p className="menu-footnote">Cookies (50g each) available solo or in bundles of 4 &amp; 6 · Snackable Bite tubs in 16 bites · Click any treat to add it to your order</p>
      </section>

      <section className="bundle-section section-pad" id="bundles">
        <div className="bundle-image"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-DOtdUizjvBgUd8xuMFX6TK0ell0PxW.png" alt="Soft Bakes cookie bundle menu with an assortment of handmade cookies" loading="lazy" /></div>
        <div className="bundle-copy">
          <div className="section-kicker"><span>03</span> A box full of happy</div>
          <h2>Good things<br />come in <em>bundles.</em></h2>
          <p>Picking just one? Hard. A box of favorites? Much easier. Choose a classic mix, go premium, or make it a little bit of everything.</p>
          <div className="bundle-options">
            <div>
              <span>Classic Assorted</span>
              <button type="button" className="bundle-quick-btn" onClick={() => selectBundlePreset('Classic Assorted', 4)}>
                <strong>Box of 4 <small>₱ 199</small></strong>
              </button>
              <button type="button" className="bundle-quick-btn" onClick={() => selectBundlePreset('Classic Assorted', 6)}>
                <strong>Box of 6 <small>₱ 289</small></strong>
              </button>
            </div>
            <div>
              <span>Premium Assorted</span>
              <button type="button" className="bundle-quick-btn" onClick={() => selectBundlePreset('Premium Assorted', 4)}>
                <strong>Box of 4 <small>₱ 239</small></strong>
              </button>
              <button type="button" className="bundle-quick-btn" onClick={() => selectBundlePreset('Premium Assorted', 6)}>
                <strong>Box of 6 <small>₱ 349</small></strong>
              </button>
            </div>
            <div>
              <span>Soft Bakes Bundle</span>
              <button type="button" className="bundle-quick-btn" onClick={() => selectBundlePreset('Soft Bakes Bundle', 4)}>
                <strong>Box of 4 <small>₱ 219</small></strong>
              </button>
              <button type="button" className="bundle-quick-btn" onClick={() => selectBundlePreset('Soft Bakes Bundle', 6)}>
                <strong>Box of 6 <small>₱ 319</small></strong>
              </button>
            </div>
          </div>
          <a href="#box-builder" className="button button-dark">Build a box <ArrowRight aria-hidden="true" /></a>
        </div>
        <BoxBuilder
          products={PRODUCTS}
          bites={BITE_TREATS}
          presetRequest={presetRequest}
          addCookieRequest={addCookieRequest}
          addBiteRequest={addBiteRequest}
        />
      </section>

      <section className="promise section-pad"><div className="section-kicker"><span>04</span> The Soft Bakes promise</div><h2>Little details.<br /><em>Lots of heart.</em></h2><div className="promise-grid"><article><span>01</span><h3>Made with love</h3><p>Every treat is handcrafted with care, right down to the last chocolate chip.</p></article><article><span>02</span><h3>Good ingredients</h3><p>Thoughtfully chosen ingredients make the simple things taste special.</p></article><article><span>03</span><h3>Freshly prepared</h3><p>Baked in small batches so your goodies arrive at their very best.</p></article><article><span>04</span><h3>Made to be shared</h3><p>For slow afternoons, celebrations, and the people you love most.</p></article></div></section>

      <section className="kind-words section-pad"><div className="section-kicker"><span>05</span> Notes from our table</div><div className="kind-words-content"><span className="quote-mark" aria-hidden="true">“</span><div><p>Good bakes are even better when they&apos;re shared.</p><span className="kind-words-note">We&apos;re saving a little space here for your kind words.</span></div><a href="#contact" className="text-link">Send us a note <ArrowRight aria-hidden="true" /></a></div></section>

      <section className="gallery-section section-pad" id="kitchen">
        <div className="gallery-heading">
          <div className="section-kicker"><span>06</span> A peek inside the kitchen</div>
          <h2>Good things are <em>happening.</em></h2>
        </div>

        <EditorialCarousel />

        <a href="#contact" className="text-link gallery-link">Follow along for the next batch <ArrowUpRight aria-hidden="true" /></a>
      </section>

      <section className="order-section section-pad" id="contact">
        <div className="order-inner">
          <div className="section-kicker"><span>07</span> Your next sweet moment</div>
          <h2>Made you<br /><em>think of someone?</em></h2>
          <p>Tell us what you&apos;re craving or check the live status of an existing box order.</p>
          <div className="order-steps"><div><span>01</span><p>Pick your favorites</p></div><div><span>02</span><p>Place your box order</p></div><div><span>03</span><p>Track baking &amp; payment</p></div></div>
          <a className="button button-light" href="https://www.instagram.com/softbakes.co/" target="_blank" rel="noreferrer">Message us on Instagram <ArrowUpRight aria-hidden="true" /></a>
          <small>Availability, pricing, and delivery are confirmed with each order.</small>
          <a className="order-email" href="mailto:softbakesbysiestine@gmail.com">Prefer email? softbakesbysiestine@gmail.com</a>
          <OrderTracker />
        </div>
        <div className="order-aside"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-SpvPjSdecHGRFS8AcHRlXVRrmS1B3l.png" alt="Soft Bakes menu featuring classic, premium, and mixed cookie bundles" loading="lazy" /><span className="handwritten">A little something, just because.</span></div>
      </section>

      <footer className="site-footer"><div className="footer-main"><a href="#home" className="wordmark footer-wordmark"><span>Soft Bakes</span><small>BY SIESTINE</small></a><p>Handcrafted sweet treats &amp; baked goodies.<br />Made with love, always.</p><div className="footer-links"><a href="#treats">The treats</a><a href="#story">Our story</a><a href="#bundles">Cookie bundles</a><a href="#kitchen">The gazette</a><a href="#track-order">Track order</a></div><div className="social-links"><a className="social-link" href="https://www.instagram.com/softbakes.co/" target="_blank" rel="noreferrer">Instagram <ArrowUpRight aria-hidden="true" /></a><a className="social-link" href="https://www.tiktok.com/@softbakes.co" target="_blank" rel="noreferrer">TikTok <ArrowUpRight aria-hidden="true" /></a><a className="social-link" href="mailto:softbakesbysiestine@gmail.com">Email <ArrowUpRight aria-hidden="true" /></a></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Soft Bakes by Siestine</span><span>BAKED WITH LOVE, ALWAYS</span><a href="tel:+639217716116">+63 921 771 6116</a></div></footer>
    </main>
  )
}
