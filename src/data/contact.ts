// Where orders arrive. Footer.tsx and Navbar.tsx still carry their own copies of these links.
export const WHATSAPP = 'https://wa.me/213559315935';
export const INSTAGRAM = 'https://www.instagram.com/les_merveilles_de_mimi_';
export const FACEBOOK = 'https://www.facebook.com/profile.php?id=100032452882424&locale=fr_FR';
export const PHONE = '+213 559 31 59 35';

/** Opens a WhatsApp chat with the order already written. */
export const orderLink = (greeting: string, sweet: string): string => `${WHATSAPP}?text=${encodeURIComponent(`${greeting} ${sweet}`)}`;
