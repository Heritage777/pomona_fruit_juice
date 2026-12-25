import { useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { EffectCoverflow, Keyboard, Mousewheel, Pagination } from 'swiper/modules';
import { useScrollReveal } from './useScrollReveal';

import 'swiper/css';
import 'swiper/css/effect-coverflow';
import 'swiper/css/pagination';
import './Products.css';

const categories = ['Sips', 'Blends', 'Bites'];

function groupProducts(products) {
  const groups = new Map();
  products.forEach(product => {
    const key = `${product.category}:${product.name}`;
    const group = groups.get(key) || {
      key,
      name: product.name,
      category: product.category,
      description: product.description,
      image: product.image,
      variants: []
    };
    group.variants.push(product);
    groups.set(key, group);
  });
  return [...groups.values()];
}

function Products({ products = [], onAddToCart }) {
  const [selectedVariants, setSelectedVariants] = useState({});
  useScrollReveal();

  return (
    <section className="our-juices-section" id="shop">
      <div className="our-juices-container">
        <div className="section-header-wrap reveal">
          <div className="section-header-left">
            <div className="header-accent-line" />
            <h2 className="section-title">Fresh from Pomona</h2>
            <p className="section-subtitle">
              Preorder natural fruit refreshments for our Tuesday and Saturday deliveries.
            </p>
            <div className="offer-showcase" aria-label="Current Pomona offers">
              <div className="offer-showcase-heading">
                <div>
                  <span className="offer-eyebrow">Pomona perks</span>
                  <h3>More in your basket, more to save</h3>
                </div>
                <p>Discounts are applied automatically at checkout.</p>
              </div>

              <div className="offer-grid">
                <article className="offer-card everyday-offer">
                  <div className="offer-card-copy">
                    <span className="offer-label">Everyday offer</span>
                    <h4>Mix, match &amp; save</h4>
                    <p>Save ₦500 for every 3 bottles across Sips and Blends.</p>
                  </div>
                  <div className="offer-value" aria-label="500 naira off">
                    <span>₦500</span>
                    <small>OFF</small>
                  </div>
                </article>

                <article className="offer-card bulk-offer">
                  <div className="offer-card-copy">
                    <span className="offer-label">Bulk order rewards</span>
                    <h4>Stock up. Save more.</h4>
                    <p>Every item counts across Sips, Blends and Bites.</p>
                  </div>
                  <div className="bulk-tier-list" aria-label="Bulk discount tiers">
                    <div className="bulk-tier">
                      <strong>5%</strong>
                      <span>20–49 items</span>
                    </div>
                    <div className="bulk-tier">
                      <strong>7%</strong>
                      <span>50–99 items</span>
                    </div>
                    <div className="bulk-tier">
                      <strong>10%</strong>
                      <span>100+ items</span>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </div>

        {categories.map(category => {
          const categoryProducts = groupProducts(
            products.filter(product => product.category === category)
          );
          if (!categoryProducts.length) return null;

          return (
            <section className="product-category" key={category} aria-labelledby={`category-${category}`}>
              <h3 id={`category-${category}`} className="product-category-title">{category}</h3>
              <div className="carousel-stage">
                <Swiper
                  modules={[EffectCoverflow, Keyboard, Mousewheel, Pagination]}
                  effect="coverflow"
                  grabCursor
                  centeredSlides
                  slidesPerView="auto"
                  initialSlide={Math.min(1, categoryProducts.length - 1)}
                  keyboard={{ enabled: true }}
                  mousewheel={{ forceToAxis: true }}
                  pagination={{ clickable: true }}
                  coverflowEffect={{
                    rotate: 25,
                    stretch: 0,
                    depth: 200,
                    modifier: 1,
                    slideShadows: true
                  }}
                  breakpoints={{
                    320: { slidesPerView: 1.2, spaceBetween: 10 },
                    768: { slidesPerView: 2.2, spaceBetween: 20 },
                    1024: { slidesPerView: 3, spaceBetween: 30 }
                  }}
                  className="products-swiper"
                >
                  {categoryProducts.map((product, index) => {
                    const selectedVariant = product.variants.find(
                      variant => variant.id === selectedVariants[product.key]
                    ) || product.variants[0];

                    return (
                      <SwiperSlide key={product.key} className="carousel-slide">
                        <article className={`product-card reveal reveal-stagger-${(index % 4) + 1}${selectedVariant.available === false ? ' is-out-of-stock' : ''}`}>
                          <div className="product-image-container">
                            <img src={product.image} alt={product.name} className="product-img" loading="lazy" decoding="async" />
                            {selectedVariant.available === false && (
                              <span className="out-of-stock-badge">Out of stock</span>
                            )}
                          </div>
                          <div className="product-info">
                            <h4 className="product-name">{product.name}</h4>
                            {product.variants.length > 1 ? (
                              <div className="product-size-options" aria-label={`${product.name} bottle size`}>
                                {product.variants.map(variant => (
                                  <button
                                    type="button"
                                    className={`product-size-option ${selectedVariant.id === variant.id ? 'selected' : ''} ${variant.available === false ? 'unavailable' : ''}`}
                                    key={variant.id}
                                    aria-pressed={selectedVariant.id === variant.id}
                                    aria-label={`${variant.size}${variant.available === false ? ', out of stock' : ''}`}
                                    onClick={() => setSelectedVariants(current => ({
                                      ...current,
                                      [product.key]: variant.id
                                    }))}
                                  >
                                    {variant.size}
                                  </button>
                                ))}
                              </div>
                            ) : selectedVariant.size ? (
                              <span className="product-size">{selectedVariant.size}</span>
                            ) : null}
                            <p className="product-desc">{product.description}</p>
                            <div className="product-footer">
                              <span className="product-price">₦{Number(selectedVariant.price).toLocaleString()}</span>
                              <button
                                type="button"
                                className={`add-to-cart-btn${selectedVariant.available === false ? ' disabled' : ''}`}
                                onClick={() => onAddToCart?.(selectedVariant)}
                                disabled={selectedVariant.available === false}
                                aria-label={selectedVariant.available === false
                                  ? `${product.name}${selectedVariant.size ? ` ${selectedVariant.size}` : ''} is out of stock`
                                  : `Add ${product.name}${selectedVariant.size ? ` ${selectedVariant.size}` : ''} to cart`}
                              >
                                {selectedVariant.available === false ? 'Out' : (
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="12" y1="5" x2="12" y2="19" />
                                    <line x1="5" y1="12" x2="19" y2="12" />
                                  </svg>
                                )}
                              </button>
                            </div>
                          </div>
                        </article>
                      </SwiperSlide>
                    );
                  })}
                </Swiper>
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}

export default Products;
