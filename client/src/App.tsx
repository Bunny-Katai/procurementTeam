import { useEffect, useMemo, useState } from 'react'
import { createOrder, getOrders, getProducts } from './services/api'
import type { Order, ProductCatalogItem } from './types/models'
import './App.css'

const localTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Denver',
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatLocalTime(isoTimestamp: string) {
  const parsed = new Date(isoTimestamp)

  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp
  }

  return `${localTimeFormatter.format(parsed)} MT`
}

function App() {
  const [products, setProducts] = useState<ProductCatalogItem[]>([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [activeView, setActiveView] = useState<'products' | 'create' | 'submitted'>('products')
  const [submittedBy, setSubmittedBy] = useState('Procurement User')
  const [notes, setNotes] = useState('')
  const [selectedProductIds, setSelectedProductIds] = useState<Record<number, number>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const categories = useMemo(
    () => Array.from(new Set(products.map((product) => product.category))).sort(),
    [products],
  )

  const filteredProducts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    return products.filter((product) => {
      const matchesCategory = selectedCategory ? product.category === selectedCategory : true
      const matchesSearch =
        normalizedSearch.length === 0
          ? true
          : `${product.name} ${product.id} ${product.category}`
              .toLowerCase()
              .includes(normalizedSearch)

      return matchesCategory && matchesSearch
    })
  }, [products, searchTerm, selectedCategory])

  const selectedItems = useMemo(
    () =>
      Object.entries(selectedProductIds)
        .map(([id, quantity]) => {
          const product = products.find((candidate) => candidate.id === Number(id))
          if (!product || quantity <= 0) {
            return null
          }

          return { product, quantity }
        })
        .filter((value): value is { product: ProductCatalogItem; quantity: number } => value !== null),
    [products, selectedProductIds],
  )

  async function loadProducts() {
    setIsLoading(true)
    setError('')

    try {
      const productData = await getProducts('')
      setProducts(productData)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to load products.')
    } finally {
      setIsLoading(false)
    }
  }

  async function loadOrders() {
    try {
      const orderData = await getOrders()
      setOrders(orderData)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load orders.')
    }
  }

  useEffect(() => {
    void Promise.all([loadProducts(), loadOrders()])
  }, [])

  function setQuantity(productId: number, quantity: number) {
    const clampedQuantity = Math.max(0, Math.min(999, Math.floor(quantity)))

    setSelectedProductIds((previous) => ({
      ...previous,
      [productId]: clampedQuantity,
    }))
  }

  function handleQuantityChange(productId: number, rawValue: string) {
    const numericValue = rawValue.replace(/[^0-9]/g, '')

    if (numericValue === '') {
      setQuantity(productId, 0)
      return
    }

    setQuantity(productId, Number(numericValue))
  }

  async function handleCreateOrder() {
    if (!submittedBy.trim() || selectedItems.length === 0) {
      setError('Add your name and at least one product before creating an order.')
      setSuccessMessage('')
      return
    }

    setIsSubmitting(true)
    setError('')
    setSuccessMessage('')

    try {
      const createdOrder = await createOrder({
        submittedBy,
        notes,
        items: selectedItems.map(({ product, quantity }) => ({
          productId: product.id,
          productName: product.name,
          quantity,
          unit: product.unit,
        })),
      })

      setSelectedProductIds({})
      setNotes('')
      setSuccessMessage(
        `Order #${createdOrder.id} created. The backend captured the current product price at submit time.`,
      )
      await loadOrders()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Failed to create order.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="app-shell">
      <header>
        <h1>Product Catalog and Order Entry</h1>
      </header>

      <nav className="menu-bar" aria-label="Main views">
        <button
          type="button"
          className={activeView === 'products' ? 'menu-button active' : 'menu-button'}
          onClick={() => setActiveView('products')}
        >
          Product Category
        </button>
        <button
          type="button"
          className={activeView === 'create' ? 'menu-button active' : 'menu-button'}
          onClick={() => setActiveView('create')}
        >
          Create Order
        </button>
        <button
          type="button"
          className={activeView === 'submitted' ? 'menu-button active' : 'menu-button'}
          onClick={() => setActiveView('submitted')}
        >
          Submitted Order
        </button>
      </nav>

      {error && <p className="message">{error}</p>}
      {successMessage && <p className="message success">{successMessage}</p>}

      {activeView === 'products' && (
        <section className="grid one-column">
          <article className="card">
            <div className="section-heading">
              <div>
                <h2>Product Category</h2>
                <p className="helper-text">Use search and category filters to browse the catalog from the API.</p>
              </div>
              <button type="button" onClick={() => void loadProducts()} disabled={isLoading}>
                {isLoading ? 'Loading...' : 'Refresh'}
              </button>
            </div>

            <div className="card controls nested-controls">
              <label>
                Search
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search by product, SKU, category"
                />
              </label>
              <label>
                Category
                <select
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value)}
                >
                  <option value="">All</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Unit</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr key={product.id}>
                      <td>{product.id}</td>
                      <td>{product.name}</td>
                      <td>{product.category}</td>
                      <td>{product.unit}</td>
                      <td>${(product.currentPrice ?? 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!isLoading && filteredProducts.length === 0 && (
              <p className="empty-state">No products found for the current filters.</p>
            )}
          </article>
        </section>
      )}

      {activeView === 'create' && (
        <section className="grid one-column">
          <article className="card order-panel">
            <h2>Create Order</h2>

            <label>
              Submitted by
              <input value={submittedBy} onChange={(event) => setSubmittedBy(event.target.value)} />
            </label>

            <label>
              Order notes
              <input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optional notes" />
            </label>

            <h3>Selected Items</h3>
            <ul className="selected-list">
              {selectedItems.map(({ product, quantity }) => (
                <li key={product.id}>
                  <span>{product.name}</span>
                  <span>
                    {quantity} {product.unit} @ ${(product.currentPrice ?? 0).toFixed(2)}
                  </span>
                </li>
              ))}
              {selectedItems.length === 0 && <li>No items selected yet.</li>}
            </ul>

            <h3>Pick Products</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Current Price</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr key={product.id}>
                      <td>{product.id}</td>
                      <td>{product.name}</td>
                      <td>
                        <input
                          className="quantity-input"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="0"
                          value={selectedProductIds[product.id] ? String(selectedProductIds[product.id]) : ''}
                          onChange={(event) => handleQuantityChange(product.id, event.target.value)}
                        />
                      </td>
                      <td>${(product.currentPrice ?? 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="button-row">
              <button type="button" onClick={() => void handleCreateOrder()} disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Create Order'}
              </button>
            </div>
          </article>
        </section>
      )}

      {activeView === 'submitted' && (
        <section className="grid one-column">
          <article className="card order-history-panel">
            <h2>Submitted Order</h2>

            <ul className="order-list">
              {orders.map((order) => (
                <li key={order.id} className="order-list-item">
                  <div>
                    <strong>Order #{order.id}</strong>
                    <div>
                      Submitted by {order.submittedBy} on {formatLocalTime(order.submittedAtUtc)}
                    </div>
                    <div>Status: {order.status}</div>
                  </div>
                  <div>
                    {order.items.length} item{order.items.length === 1 ? '' : 's'}
                  </div>
                </li>
              ))}
              {orders.length === 0 && <li className="empty-state">No saved orders yet.</li>}
            </ul>
          </article>
        </section>
      )}
    </main>
  )
}

export default App
