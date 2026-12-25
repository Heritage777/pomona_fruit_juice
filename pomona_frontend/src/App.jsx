
import { useState, useEffect } from 'react';
import { useScrollReveal } from './useScrollReveal';
import Navbar from './Navbar';
import Hero from './Hero';
import Products from './Products';
import WhyChooseUs from './WhyChooseUs';
import HeroBanner from './HeroBanner';
import Testimonials from './Testimonials';
import Footer from './Footer';
import CartDrawer from './CartDrawer';
import AdminDashboard from './AdminDashboard';
import Newsletter from './Newsletter';
import Stats from './Stats';
import AboutDrawer from './AboutDrawer';
import ContactDrawer from './ContactDrawer';
import heroImage from './assets/hero.png';
import pinemelonImage from './assets/pinemelon.JPG';
import tangyBlendImage from './assets/tangy-blend.JPG';
import pineSmoothieImage from './assets/pine-smoothie.JPG';
import melonSmoothieImage from './assets/melon-smoothie.JPG';
import tropicalGlowImage from './assets/tropical-glow.JPG';
import basicFruitCupImage from './assets/basic-fruit-cup.jpg';
import basicFruitBowlImage from './assets/basic-fruit-bowl.jpg';
import assortedFruitCupImage from './assets/assorted-fruit-cup.jpg';
import assortedFruitBowlImage from './assets/assorted-fruit-bowl.jpg';

// Assets
import customer1 from './assets/customer1.jpg';
import customer2 from './assets/customer2.jpg';
import customer3 from './assets/customer3.jpg';

const productImages = {
  'pinemelon-35cl': pinemelonImage,
  'pinemelon-50cl': pinemelonImage,
  'tangy-blend-35cl': tangyBlendImage,
  'tangy-blend-50cl': tangyBlendImage,
  'pine-smoothie': pineSmoothieImage,
  'melon-smoothie': melonSmoothieImage,
  'tropical-glow-35cl': tropicalGlowImage,
  'tropical-glow-50cl': tropicalGlowImage,
  'basic-fruit-cup': basicFruitCupImage,
  'basic-fruit-bowl': basicFruitBowlImage,
  'assorted-fruit-cup': assortedFruitCupImage,
  'assorted-fruit-bowl': assortedFruitBowlImage
};

const initialProducts = [
  { id: 'pinemelon-35cl', name: 'Pinemelon', category: 'Sips', size: '35cl', description: 'Fresh pineapple and watermelon.', price: 2500 },
  { id: 'pinemelon-50cl', name: 'Pinemelon', category: 'Sips', size: '50cl', description: 'Fresh pineapple and watermelon.', price: 3000 },
  { id: 'tangy-blend-35cl', name: 'Tangy Blend', category: 'Sips', size: '35cl', description: 'Pineapple, cucumber and a dash of ginger.', price: 2500 },
  { id: 'tangy-blend-50cl', name: 'Tangy Blend', category: 'Sips', size: '50cl', description: 'Pineapple, cucumber and a dash of ginger.', price: 3000 },
  { id: 'tropical-glow-35cl', name: 'Tropical Glow', category: 'Sips', size: '35cl', description: 'Pineapple, carrots and a dash of ginger.', price: 3000 },
  { id: 'tropical-glow-50cl', name: 'Tropical Glow', category: 'Sips', size: '50cl', description: 'Pineapple, carrots and a dash of ginger.', price: 3500 },
  { id: 'melon-smoothie', name: 'Melon Smoothie', category: 'Blends', size: '35cl', description: 'Watermelon, banana and yogurt.', price: 3500 },
  { id: 'pine-smoothie', name: 'Pine Smoothie', category: 'Blends', size: '35cl', description: 'Pineapple and coconut.', price: 4000 },
  { id: 'basic-fruit-cup', name: 'Basic Fruit Cup', category: 'Bites', size: '', description: 'Pineapple, watermelon and cucumber.', price: 1500 },
  { id: 'assorted-fruit-cup', name: 'Assorted Fruit Cup', category: 'Bites', size: '', description: 'Pineapple, watermelon, cucumber, apples and grapes.', price: 2000 },
  { id: 'basic-fruit-bowl', name: 'Basic Fruit Bowl', category: 'Bites', size: '', description: 'Pineapple, watermelon and cucumber.', price: 3000 },
  { id: 'assorted-fruit-bowl', name: 'Assorted Fruit Bowl', category: 'Bites', size: '', description: 'Pineapple, watermelon, cucumber, apples and grapes.', price: 4000 },
].map(product => ({ ...product, image: productImages[product.id] || heroImage }));

const whyChooseData = [
  {
    title: 'Real Ingredients',
    description:
      'Made from 100% natural fruits, no artificial flavours or preservatives.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.4 19 2c1 2 1.5 3.5.4 9.2A7 7 0 0 1 11 20z"></path>
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.5 12 17 12 19"></path>
      </svg>
    ),
  },
  {
    title: 'Great Taste',
    description: 'Naturally sweet, always refreshing.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10"></circle>
        <path d="M8 14s1.5 2 4 2 4-2 4-2"></path>
        <line x1="9" y1="9" x2="9.01" y2="9"></line>
        <line x1="15" y1="9" x2="15.01" y2="9"></line>
      </svg>
    ),
  },
  {
    title: 'Health Focused',
    description: 'Packed with vitamins, minerals and goodness for your body.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
      </svg>
    ),
  },
  {
    title: 'Convenient',
    description: 'Order easily online and get it delivered to your doorstep.',
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="1" y="3" width="15" height="13"></rect>
        <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
        <circle cx="5.5" cy="18.5" r="2.5"></circle>
        <circle cx="18.5" cy="18.5" r="2.5"></circle>
      </svg>
    ),
  },
];

const customerReviews = [
  {
    quote:
      "Pomona Tangy Blend is that GIRL!!! Especially after morning exercise when your throat is begging for something cold and refreshing.",
    name: 'Mide',
    image: customer1,
  },
  {
    quote:
      "A great way to kick off the day. The liquid bliss is more viscous compared to the others. The refreshing red is the sweetest and the tropical blend gives that natural taste.",
    name: 'Razaq',
    image: customer2,
  },
  {
    quote:
      'Tangy blend is my favorite.',
    name: 'Qudus',
    image: customer3,
  },
];

function App() {
  useScrollReveal();

  const [cartItems, setCartItems] = useState([]);
  const [products, setProducts] = useState(initialProducts);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const API_URL = import.meta.env.VITE_API_URL || '';

  // About drawer state
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  const openAbout = () => setIsAboutOpen(true);
  const closeAbout = () => setIsAboutOpen(false);

  const [isContactOpen, setIsContactOpen] = useState(false);

const openContact = () => setIsContactOpen(true);
const closeContact = () => setIsContactOpen(false);

  // Admin view state (listens to #admin in URL)
  const [isAdminView, setIsAdminView] = useState(
    window.location.hash === '#admin'
  );

  useEffect(() => {
    const handleHashChange = () => {
      setIsAdminView(window.location.hash === '#admin');
    };

    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    if (isAdminView) return undefined;
    fetch(`${API_URL}/api/storefront/config`)
      .then(response => {
        if (!response.ok) throw new Error('Could not load product availability.');
        return response.json();
      })
      .then(data => {
        if (data.success && Array.isArray(data.products)) {
          setProducts(data.products.map(product => ({
            ...product,
            image: productImages[product.id] || heroImage
          })));
        }
      })
      .catch(error => console.error('Failed to load storefront catalog:', error));
    return undefined;
  }, [API_URL, isAdminView]);

  // Dark mode state management (persisted in localStorage)
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('pomona_theme') === 'dark';
  });

  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.add('dark-mode');
      localStorage.setItem('pomona_theme', 'dark');
    } else {
      document.body.classList.remove('dark-mode');
      localStorage.setItem('pomona_theme', 'light');
    }
  }, [isDarkMode]);

  const handleToggleTheme = () => {
    setIsDarkMode((prev) => !prev);
  };

  // Add product to cart handler
  const handleAddToCart = (product) => {
    setCartItems((prevItems) => {
      const existingItem = prevItems.find(
        (item) => item.id === product.id
      );

      if (existingItem) {
        return prevItems.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...prevItems, { ...product, quantity: 1 }];
    });

    setIsCartOpen(true);
  };

  // Update quantity handler (+ / -)
  const handleUpdateQuantity = (id, newQuantity) => {
    if (newQuantity <= 0) {
      handleRemoveItem(id);
      return;
    }

    setCartItems((prevItems) =>
      prevItems.map((item) =>
        item.id === id ? { ...item, quantity: newQuantity } : item
      )
    );
  };

  // Remove item handler
  const handleRemoveItem = (id) => {
    setCartItems((prevItems) =>
      prevItems.filter((item) => item.id !== id)
    );
  };

  // Total cart count for Navbar badge
  const totalCartCount = cartItems.reduce(
    (acc, item) => acc + item.quantity,
    0
  );

  // Render Admin Dashboard when URL hash is #admin
  if (isAdminView) {
    return <AdminDashboard />;
  }

  return (
    <main>
<Navbar 
  cartCount={totalCartCount} 
  onOpenCart={() => setIsCartOpen(true)}
  isDarkMode={isDarkMode}
  onToggleTheme={handleToggleTheme}
  onAboutClick={openAbout}
  onContactClick={openContact}
/>

      <Hero />

      <Products
        products={products}
        onAddToCart={handleAddToCart}
        onViewAll={() => alert('Navigating to all products')}
      />

      <WhyChooseUs
        title="Why Choose Pomona?"
        features={whyChooseData}
      />

      <Stats />



      <Testimonials
        title="What Our Customers Say"
        reviews={customerReviews}
        />
        <HeroBanner onShopNow={() => setIsCartOpen(true)} />

      <Newsletter />

      <Footer onAboutClick={openAbout} onContactClick={openContact} />

      {/* Slide-out Cart & Order Ticket Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
      />

      {/* About Drawer */}
      <AboutDrawer
        isOpen={isAboutOpen}
        onClose={closeAbout}
      />

      <ContactDrawer
  isOpen={isContactOpen}
  onClose={closeContact}
/>
    </main>
  );
}

export default App;
