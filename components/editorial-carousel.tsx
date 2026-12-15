'use client'

export type EditorialPhoto = {
  id: string
  name: string
  src: string
  alt: string
  panelNo: string
}

export const EDITORIAL_PHOTOS: EditorialPhoto[] = [
  {
    id: 'shreks-bites',
    name: 'Shrek’s Bites',
    src: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-wJMJ34eT1U6XM6aJZ9qHfPk7u7HDGZ.png',
    alt: "Shrek's Bites matcha bar bites with white chocolate chips",
    panelNo: '01',
  },
  {
    id: 'classic-crumble',
    name: 'The Classic Crumble',
    src: '/bakes/The Classic Crumble.jpg',
    alt: 'The Classic Crumble golden chocolate chip cookie',
    panelNo: '02',
  },
  {
    id: 'crimson-kiss',
    name: 'Crimson Kiss',
    src: '/bakes/Crimson Kiss.jpg',
    alt: 'Crimson Kiss red velvet cheesecake cookie',
    panelNo: '03',
  },
  {
    id: 'campfire-dream',
    name: 'Campfire Dream',
    src: '/bakes/Campire Dream.jpg',
    alt: 'Campfire Dream toasted marshmallow s’mores cookie',
    panelNo: '04',
  },
  {
    id: 'lil-fudgies',
    name: 'Lil’ Fudgies',
    src: "/bakes/Lil' Fudgies.jpg",
    alt: "Lil' Fudgies rich chocolate brownie bites",
    panelNo: '05',
  },
  {
    id: 'brown-butter-noir',
    name: 'Brown Butter Noir',
    src: '/bakes/Brown Butter noir.jpg',
    alt: 'Brown Butter Noir chocolate chunk cookie',
    panelNo: '06',
  },
  {
    id: 'matcha-berry-bliss',
    name: 'Matcha-Berry Bliss',
    src: '/bakes/Matcha Berry Bliss.jpg',
    alt: 'Matcha-Berry Bliss cookie with strawberry cream cheese swirl',
    panelNo: '07',
  },
]

const MARQUEE_ITEMS = [...EDITORIAL_PHOTOS, ...EDITORIAL_PHOTOS]

export function EditorialCarousel() {
  return (
    <div
      className="editorial-carousel"
      aria-label="Soft Bakes kitchen editorial photo showcase"
    >
      <div className="gazette-masthead">
        <span>VOL. 01 · KITCHEN CHRONICLES</span>
        <strong>THE SOFT BAKES GAZETTE</strong>
        <span>SAN PABLO CITY · SMALL-BATCH EDITION</span>
      </div>

      <div className="photo-marquee-viewport">
        <div className="photo-marquee-track">
          {MARQUEE_ITEMS.map((photo, idx) => (
            <div className="photo-marquee-slide" key={`${photo.id}-${idx}`}>
              <figure className="comic-photo-card">
                <div className="comic-photo-frame">
                  <img src={photo.src} alt={photo.alt} loading="lazy" />
                  <span className="comic-panel-no">NO. {photo.panelNo}</span>
                </div>
                <figcaption className="comic-photo-name">{photo.name}</figcaption>
              </figure>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
