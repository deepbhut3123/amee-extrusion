const logo = new URL('../../../image.png', import.meta.url).href;

export default function BrandLogo({ className = '' }: { className?: string }) {
  return <img className={`brand-logo ${className}`} src={logo} alt="Amee Extrusion LLP" />;
}
