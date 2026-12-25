"use client";

import { useState, type ReactNode } from "react";

type Tab = "deliveries" | "map" | "pending";

export default function DriverWorkspaceTabs({
  deliveriesContent,
  mapContent,
  pendingContent,
  deliveryCount,
  invoiceCount,
  pendingCount,
}: {
  deliveriesContent: ReactNode;
  mapContent: ReactNode;
  pendingContent: ReactNode;
  deliveryCount: number;
  invoiceCount: number;
  pendingCount: number;
}) {
  const [activeTab, setActiveTab] = useState<Tab>("deliveries");
  const tabs: { id: Tab; label: string; count: number; hint: string }[] = [
    { id: "deliveries", label: "Deliveries", count: deliveryCount, hint: "Assigned invoices and delivery details" },
    { id: "map", label: "Map", count: deliveryCount, hint: "Saved customer shop locations" },
    { id: "pending", label: "Pending", count: pendingCount, hint: "Deliveries still to be completed" },
  ];

  return (
    <section className="driver-workspace-sections" aria-label="Driver workspace sections">
      <div className="driver-workspace-tabs" role="tablist" aria-label="Delivery workspace">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={"driver-tab-" + tab.id}
            aria-selected={activeTab === tab.id}
            aria-controls={"driver-panel-" + tab.id}
            className={"driver-workspace-tab" + (activeTab === tab.id ? " active" : "")}
            onClick={() => setActiveTab(tab.id)}
          >
            <span>{tab.label}</span>
            <b>{tab.count}</b>
          </button>
        ))}
      </div>
      <div className="driver-tab-caption">
        {tabs.find((tab) => tab.id === activeTab)?.hint}
        {activeTab === "deliveries" && <span>{invoiceCount} invoice{invoiceCount === 1 ? "" : "s"}</span>}
      </div>
      <div
        id="driver-panel-deliveries"
        role="tabpanel"
        aria-labelledby="driver-tab-deliveries"
        hidden={activeTab !== "deliveries"}
      >
        {deliveriesContent}
      </div>
      <div
        id="driver-panel-map"
        role="tabpanel"
        aria-labelledby="driver-tab-map"
        hidden={activeTab !== "map"}
      >
        {mapContent}
      </div>
      <div
        id="driver-panel-pending"
        role="tabpanel"
        aria-labelledby="driver-tab-pending"
        hidden={activeTab !== "pending"}
      >
        {pendingContent}
      </div>
    </section>
  );
}
