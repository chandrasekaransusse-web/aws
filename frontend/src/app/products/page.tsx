import Link from 'next/link';
import { queryProducts } from '@/lib/appsync';

export default async function ProductsPage() {
  const products = await queryProducts();

  return (
    <div>
      <div className="card">
        <h2>Products</h2>
        <p>Connected to GraphQL in subsequent iteration. Mock data shown.</p>
      </div>
      {products.map((product) => (
        <div className="card" key={product.product_id}>
          <h3>{product.title}</h3>
          <p>ID: {product.product_id}</p>
          <p>{product.marketplace} / {product.language}</p>
          <Link href={`/products/${product.product_id}`}>Open</Link>
        </div>
      ))}
    </div>
  );
}
