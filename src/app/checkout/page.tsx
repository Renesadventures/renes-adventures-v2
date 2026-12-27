import { redirect } from 'next/navigation';

/** This used to be a "Checkout coming soon" placeholder that two Book buttons led to. */
export default function CheckoutPage() {
  redirect('/book');
}
