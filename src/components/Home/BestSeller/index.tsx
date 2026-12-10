"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import SingleListItem from "@/components/Shop/SingleListItem";
import { productService } from "@/services/productService";
import type { Product } from "@/types/product";

const Reveal = ({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -60px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: visible ? `${delay}ms` : "0ms" }}
      className={`transition-all duration-700 ease-out motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
      } ${className}`}
    >
      {children}
    </div>
  );
};

const SkeletonCard = () => (
  <div className="flex items-center gap-5 rounded-xl bg-white p-4 animate-pulse">
    <div className="h-[140px] w-[140px] shrink-0 rounded-lg bg-gray-2" />
    <div className="flex-1 space-y-3">
      <div className="h-3 w-24 rounded bg-gray-2" />
      <div className="h-4 w-full rounded bg-gray-2" />
      <div className="h-4 w-2/3 rounded bg-gray-2" />
      <div className="h-5 w-20 rounded bg-gray-2" />
    </div>
  </div>
);

const BestSeller = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBestSellers = async () => {
      try {
        const response = await productService.getBestSellers();

        if (response.status) {
          setProducts(response.data);
        }
      } catch (error) {
        console.error("Failed to fetch best sellers:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBestSellers();
  }, []);

  return (
    <section className="overflow-hidden bg-gray-1 py-14 lg:py-20">
      <div className="max-w-[1170px] w-full mx-auto px-4 sm:px-8 xl:px-0">
        {/* Header */}
        <Reveal>
          <div className="mb-10 flex items-end justify-between gap-4">
            <div>
              <span className="flex items-center gap-2.5 font-medium text-dark mb-1.5">
                <Image
                  src="/images/icons/icon-07.svg"
                  alt=""
                  width={17}
                  height={17}
                />
                This Month
              </span>

              <h2 className="font-semibold text-xl xl:text-heading-5 text-dark">
                Best Sellers
              </h2>
              <span className="mt-3 block h-1 w-12 rounded-full bg-blue" />
            </div>

            <Link
              href="/shop-without-sidebar"
              className="inline-flex items-center gap-2 text-custom-sm font-medium text-dark ease-out duration-200 hover:text-blue"
            >
              View All
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 8h10M9 4l4 4-4 4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>
        </Reveal>

        {/* Grid */}
        {loading || products.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7.5">
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <Reveal key={i} delay={(i % 3) * 120}>
                    <SkeletonCard />
                  </Reveal>
                ))
              : products.map((item, i) => (
                  <Reveal key={item.id} delay={(i % 3) * 120}>
                    <div className="h-full transition-all duration-300 ease-out hover:-translate-y-1.5 hover:drop-shadow-[0_16px_20px_rgba(0,0,0,0.10)] [&>*]:h-full">
                      <SingleListItem item={item} />
                    </div>
                  </Reveal>
                ))}
          </div>
        ) : (
          <Reveal>
            <div className="rounded-xl border border-dashed border-gray-3 bg-white py-14 text-center">
              <p className="font-medium text-dark">
                No best-selling products available this month.
              </p>
              <p className="mt-1 text-custom-sm text-dark-4">
                Please check back soon.
              </p>
            </div>
          </Reveal>
        )}

        {/* CTA */}
        <Reveal delay={150}>
          <div className="text-center mt-12 sm:mt-14">
            <Link
              href="/shop-without-sidebar"
              className="inline-flex font-medium text-custom-sm py-3 px-7 sm:px-12.5 rounded-md border border-gray-3 bg-white text-dark ease-out duration-200 hover:bg-dark hover:text-white hover:border-transparent"
            >
              View All
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
};

export default BestSeller;