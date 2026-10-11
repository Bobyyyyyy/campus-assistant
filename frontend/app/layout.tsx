import { Geist, Geist_Mono } from "next/font/google";
import NavBar from "../components/NavBar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default function RootLayout({ children }: LayoutProps<"/">) {

/* 
 * Loads the Geist fonts, sets `lang="it"`, and places the `NavBar` 
 * at the top with the page content filling the remaining height.
 */

  return (
    <html
      lang="it"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full flex flex-col overflow-hidden">
        <NavBar />
        <main className="min-h-0 flex-1">{children}</main>
      </body>
    </html>
  );
}