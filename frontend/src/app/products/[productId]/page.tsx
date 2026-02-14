export default async function ProductDetailPage({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  return (
    <div className="card">
      <h2>Product {productId}</h2>
      <p>Detail page scaffold for uploads, asset library, and draft editor.</p>
    </div>
  );
}
