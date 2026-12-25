"use client";

import { useMemo, useState } from "react";

type Customer = {
  id: string; customer_name: string; company_name: string | null; phone: string | null;
  email: string | null; address: string | null; area: string | null; city: string | null;
  latitude: number | null; longitude: number | null; created_at: string;
};

export default function CustomerDirectory({ customers }: { customers: Customer[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return customers;
    return customers.filter((c) => [c.customer_name,c.company_name,c.phone,c.email,c.address,c.area,c.city]
      .some((v) => (v || "").toLocaleLowerCase().includes(term)));
  }, [customers, query]);

  return <>
    <input className="customer-directory-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customer or shop name, phone, area…" aria-label="Search customers" />
    {filtered.length === 0 ? <div className="empty-state"><strong>No matching customers</strong><p>Try a different customer name, shop name, phone number or area.</p></div> :
      <div className="table-wrap"><table className="data-table"><thead><tr><th>CUSTOMER</th><th>CONTACT</th><th>DELIVERY LOCATION</th><th>ADDED</th></tr></thead><tbody>
        {filtered.map((customer) => <tr key={customer.id}><td><strong>{customer.customer_name}</strong><small>{customer.company_name || "Individual customer"}</small></td><td>{customer.phone || "—"}<small>{customer.email || ""}</small></td><td><strong>{[customer.area, customer.city].filter(Boolean).join(", ") || "Location not entered"}</strong><small>{customer.address || ""}</small>{customer.latitude !== null && customer.longitude !== null ? <small><a href={"https://www.google.com/maps/search/?api=1&query=" + customer.latitude + "," + customer.longitude} target="_blank" rel="noreferrer">Open shop map ↗</a></small> : <small>Map pin not saved</small>}</td><td>{new Date(customer.created_at).toLocaleDateString("en-AE")}</td></tr>)}
      </tbody></table></div>}
    <small className="customer-search-count">Showing {filtered.length} of {customers.length} customers</small>
  </>;
}
