import { useEffect, useMemo, useState } from 'react'
import { createOrder, createOrderFromSavedList, createSavedList, getOrders, getProducts, getSavedLists } from './services/api'
import type { Order, ProductCatalogItem, SavedList } from './types/models'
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
  const [activeView, setActiveView] = useState<'products' | 'create' | 'submitted' | 'savedlists'>('products')
  const [submittedBy, setSubmittedBy] = useState('Procurement User')
  const [notes, setNotes] = useState('')
  const [selectedProductIds, setSelectedProductIds] = useState<Record<number, number>>({})
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [savedLists, setSavedLists] = useState<SavedList[]>([])
  const [isCreatingList, setIsCreatingList] = useState(false)
  const [newListName, setNewListName] = useState('')
  const [newListCreatedBy, setNewListCreatedBy] = useState('Procurement User')
  const [listProductQuantities, setListProductQuantities] = useState<Record<number, number>>({})
  const [orderFromListId, setOrderFromListId] = useState<number | null>(null)
  const [orderFromListSubmittedBy, setOrderFromListSubmittedBy] = useState('Procurement User')
  const [isOrderingFromList, setIsOrderingFromList] = useState(false)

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
          : `${product.name} ${product.sku} ${product.id} ${product.category}`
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

  async function loadSavedLists() {
    try {
      const listData = await getSavedLists()
      setSavedLists(listData)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load saved lists.')
    }
  }

  async function handleCreateSavedList() {
    if (!newListName.trim() || !newListCreatedBy.trim()) {
      setError('List name and your name are required.')
      return
    }

    const items = Object.entries(listProductQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => ({ productId: Number(id), defaultQuantity: qty }))

    if (items.length === 0) {
      setError('Add at least one product to the list.')
      return
    }

    setIsSubmitting(true)
    setError('')
    setSuccessMessage('')

    try {
      const savedName = newListName.trim()
      await createSavedList({ name: savedName, createdBy: newListCreatedBy.trim(), items })
      setNewListName('')
      setListProductQuantities({})
      setIsCreatingList(false)
      setSuccessMessage(`Saved list "${savedName}" created.`)
      await loadSavedLists()
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Failed to create saved list.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleOrderFromList(listId: number) {
    if (!orderFromListSubmittedBy.trim()) {
      setError('Your name is required to place an order.')
      return
    }

    setIsOrderingFromList(true)
    setError('')
    setSuccessMessage('')

    try {
      const createdOrder = await createOrderFromSavedList(listId, orderFromListSubmittedBy)
      setOrderFromListId(null)
      setSuccessMessage(`Order #${createdOrder.id} created from saved list.`)
      await loadOrders()
    } catch (orderError) {
      setError(orderError instanceof Error ? orderError.message : 'Failed to create order from list.')
    } finally {
      setIsOrderingFromList(false)
    }
  }

  function handleSaveCurrentSelectionAsList() {
    setNewListCreatedBy(submittedBy)
    setListProductQuantities({ ...selectedProductIds })
    setIsCreatingList(true)
    setActiveView('savedlists')
  }

  useEffect(() => {
    void Promise.all([loadProducts(), loadOrders(), loadSavedLists()])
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
        <h1>Product Category and Order Entry</h1>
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
        <button
          type="button"
          className={activeView === 'savedlists' ? 'menu-button active' : 'menu-button'}
          onClick={() => setActiveView('savedlists')}
        >
          Saved Lists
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
                    <th>Product ID</th>
                    <th>Product</th>
                    <th>Category</th>
                    <th>SKU</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr key={product.id}>
                      <td>{product.id}</td>
                      <td>{product.name}</td>
                      <td>{product.category}</td>
                       <td>{product.sku}</td>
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
                      <td>{product.sku}</td>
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
              {selectedItems.length > 0 && (
                <button type="button" onClick={handleSaveCurrentSelectionAsList}>
                  Save as List
                </button>
              )}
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

      {activeView === 'savedlists' && (
        <section className="grid one-column">
          <article className="card">
            <div className="section-heading">
              <h2>Saved Lists</h2>
              {!isCreatingList && (
                <button type="button" onClick={() => setIsCreatingList(true)}>
                  + New List
                </button>
              )}
            </div>

            {isCreatingList && (
              <div className="card">
                <h3>Create New Saved List</h3>
                <label>
                  List name
                  <input
                    value={newListName}
                    onChange={(event) => setNewListName(event.target.value)}
                    placeholder="e.g. Weekly Lumber Run"
                  />
                </label>
                <label>
                  Created by
                  <input
                    value={newListCreatedBy}
                    onChange={(event) => setNewListCreatedBy(event.target.value)}
                  />
                </label>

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
                        <th>Default Qty</th>
                        <th>Unit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((product) => (
                        <tr key={product.id}>
                          <td>{product.sku}</td>
                          <td>{product.name}</td>
                          <td>
                            <input
                              className="quantity-input"
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              placeholder="0"
                              value={
                                listProductQuantities[product.id]
                                  ? String(listProductQuantities[product.id])
                                  : ''
                              }
                              onChange={(event) => {
                                const raw = event.target.value.replace(/[^0-9]/g, '')
                                const qty =
                                  raw === '' ? 0 : Math.max(0, Math.min(999, Number(raw)))
                                setListProductQuantities((prev) => ({ ...prev, [product.id]: qty }))
                              }}
                            />
                          </td>
                          <td>{product.unit}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="button-row">
                  <button
                    type="button"
                    onClick={() => void handleCreateSavedList()}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Saving...' : 'Save List'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreatingList(false)
                      setNewListName('')
                      setListProductQuantities({})
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <ul className="order-list">
              {savedLists.map((list) => {
                const isExpanded = orderFromListId === list.id
                return (
                  <li key={list.id} className="order-list-item">
                    <div style={{ flex: 1 }}>
                      <strong>{list.name}</strong>
                      <div>
                        Created by {list.createdBy} &mdash;{' '}
                        {formatLocalTime(list.createdAtUtc)}
                      </div>
                      <div>
                        {list.items.length} item{list.items.length === 1 ? '' : 's'}
                      </div>
                      <ul className="selected-list" style={{ marginTop: '0.5rem' }}>
                        {list.items.map((item) => {
                          const product = products.find((p) => p.id === item.externalProductId)
                          return (
                            <li key={item.id}>
                              <span>
                                {product ? product.name : `Product #${item.externalProductId}`}
                              </span>
                              <span>
                                {item.defaultQuantity} {product?.unit ?? ''}
                              </span>
                            </li>
                          )
                        })}
                      </ul>

                      {isExpanded ? (
                        <div className="card controls" style={{ marginTop: '0.75rem' }}>
                          <label>
                            Submitted by
                            <input
                              value={orderFromListSubmittedBy}
                              onChange={(event) =>
                                setOrderFromListSubmittedBy(event.target.value)
                              }
                            />
                          </label>
                          <div className="button-row">
                            <button
                              type="button"
                              onClick={() => void handleOrderFromList(list.id)}
                              disabled={isOrderingFromList}
                            >
                              {isOrderingFromList ? 'Ordering...' : 'Confirm Order'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setOrderFromListId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          style={{ marginTop: '0.75rem' }}
                          onClick={() => {
                            setOrderFromListId(list.id)
                            setOrderFromListSubmittedBy('Procurement User')
                          }}
                        >
                          Order from this list
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
              {savedLists.length === 0 && !isCreatingList && (
                <li className="empty-state">
                  No saved lists yet. Create one to speed up repeat orders.
                </li>
              )}
            </ul>
          </article>
        </section>
      )}
    </main>
  )
}

export default App
