
"use client";

import React, { useEffect, useState ,useRef} from "react";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { stripePromise } from "@/lib/stripe";
import Image from "next/image";

export type PaymentMethodType = "COD" | "Card";

export type StripePaymentResult =
  | "succeeded"
  | "processing"
  | "failed";

export interface StripePaymentHandler {
  validate: () => Promise<boolean>;
  confirm: () => Promise<StripePaymentResult>;
}

interface PaymentMethodProps {
  value: PaymentMethodType;
  onChange: (method: PaymentMethodType) => void;
  clientSecret?: string | null;
  amount: number; // New prop
  paymentCompleted?: boolean;
  paymentProcessing?: boolean;
  onPaymentSuccess: () => void;
  onPaymentProcessing: () => void;
  onRegisterPaymentHandler: (
    handler: StripePaymentHandler | null
  ) => void;
}

interface StripeCardPaymentProps {
  paymentCompleted: boolean;
  paymentProcessing: boolean;
  onPaymentSuccess: () => void;
  onPaymentProcessing: () => void;
  onRegisterPaymentHandler: (
    handler: StripePaymentHandler | null
  ) => void;
}

const StripeCardPayment = ({
  paymentCompleted,
  paymentProcessing,
  onPaymentSuccess,
  onPaymentProcessing,
  onRegisterPaymentHandler,
}: StripeCardPaymentProps) => {
  const stripe = useStripe();
  const elements = useElements();

  const [isPaying, setIsPaying] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const isPayingRef = useRef(false);

useEffect(() => {
  if (!stripe || !elements) {
    onRegisterPaymentHandler(null);
    return;
  }

  const handler: StripePaymentHandler = {
    // Step 1: Validate card details only. No payment/order creation here.
    validate: async () => {
      if (paymentCompleted || paymentProcessing) {
        return false;
      }

      setPaymentError("");

      const { error } = await elements.submit();

      if (error) {
        setPaymentError(
          error.message || "Please check your card details."
        );
        return false;
      }

      return true;
    },

    // Step 2: Confirm payment after the backend order has been created.
    confirm: async () => {
      if (isPayingRef.current || paymentCompleted || paymentProcessing) {
        return "failed";
      }

      isPayingRef.current = true;
      setIsPaying(true);
      setPaymentError("");

      try {
        const { error, paymentIntent } = await stripe.confirmPayment({
          elements,
          confirmParams: {
            return_url: window.location.href,
          },
          redirect: "if_required",
        });

        if (error) {
          setPaymentError(
            error.message || "Unable to process your card payment."
          );
          return "failed";
        }

        if (paymentIntent?.status === "succeeded") {
          onPaymentSuccess();
          return "succeeded";
        }

        if (paymentIntent?.status === "processing") {
          onPaymentProcessing();
          return "processing";
        }

        setPaymentError(
          `Payment is not completed. Current status: ${
            paymentIntent?.status || "unknown"
          }`
        );

        return "failed";
      } catch {
        setPaymentError(
          "Something went wrong while processing your payment."
        );
        return "failed";
      } finally {
        isPayingRef.current = false;
        setIsPaying(false);
      }
    },
  };

  onRegisterPaymentHandler(handler);

  return () => {
    onRegisterPaymentHandler(null);
  };
}, [
  stripe,
  elements,
  paymentCompleted,
  paymentProcessing,
  onPaymentSuccess,
  onPaymentProcessing,
  onRegisterPaymentHandler,
]);

  if (paymentCompleted) {
    return (
      <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4">
        <p className="font-semibold text-green-700">
          Stripe payment successful.
        </p>
        <p className="mt-1 text-sm text-green-700">
          Your order is being confirmed by the server.
        </p>
      </div>
    );
  }

  if (paymentProcessing) {
    return (
      <div className="mt-4 rounded-lg border border-yellow-200 bg-yellow-50 p-4">
        <p className="font-semibold text-yellow-800">
          Payment is processing.
        </p>
        <p className="mt-1 text-sm text-yellow-800">
          Please wait while your payment is being confirmed.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <PaymentElement />

      {paymentError && (
        <p className="mt-3 text-sm text-red" role="alert">
          {paymentError}
        </p>
      )}

      {isPaying && (
        <p className="mt-3 text-sm text-gray-5">
          Processing your payment...
        </p>
      )}
    </div>
  );
};

const PaymentMethod = ({
  value,
  onChange,
  clientSecret = null,
   amount,
  paymentCompleted = false,
  paymentProcessing = false,
  onPaymentSuccess,
  onPaymentProcessing,
  onRegisterPaymentHandler,
}: PaymentMethodProps) => {
  const isCOD = value === "COD";
  const isCard = value === "Card";

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-gray-3 bg-white shadow-1 sm:mt-7.5">
      <div className="border-b border-gray-3 bg-[#F8F9FC] px-4 py-4 sm:px-8 sm:py-5">
        <h3 className="text-lg font-semibold text-dark sm:text-xl">
          Payment Method
        </h3>
        <p className="mt-1 text-sm text-gray-5">
          Choose how you would like to pay for your order.
        </p>
      </div>

      <div className="space-y-4 p-4 sm:p-8">
        {/* Cash on Delivery */}
        <label
          htmlFor="payment-cod"
          className={`flex cursor-pointer select-none items-start gap-3.5 rounded-lg border-2 p-4 transition-all ${
            isCOD
              ? "border-blue bg-[#EEF1FD]"
              : "border-gray-3 bg-white hover:border-blue/40"
          }`}
        >
          <input
            type="radio"
            name="paymentMethod"
            id="payment-cod"
            value="COD"
            checked={isCOD}
            onChange={() => onChange("COD")}
            className="sr-only"
          />

          <span
            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
              isCOD ? "border-blue bg-white" : "border-gray-4 bg-white"
            }`}
          >
            {isCOD && <span className="h-2.5 w-2.5 rounded-full bg-blue" />}
          </span>

          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-gray-3">
            <Image
              src="/images/checkout/cash.svg"
              alt="Cash on delivery"
              width={22}
              height={22}
            />
          </span>

          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-dark">
              Cash on delivery
            </span>
            <span className="mt-1 block text-sm text-gray-5">
              Pay when your order arrives at your doorstep.
            </span>
          </span>
        </label>

        {/* Card Payment */}
        <div
          className={`overflow-hidden rounded-lg border-2 transition-all ${
            isCard ? "border-blue bg-[#EEF1FD]" : "border-gray-3 bg-white"
          }`}
        >
          <label
            htmlFor="payment-card"
            className="flex cursor-pointer select-none items-start gap-3.5 p-4"
          >
            <input
              type="radio"
              name="paymentMethod"
              id="payment-card"
              value="Card"
              checked={isCard}
              onChange={() => onChange("Card")}
              className="sr-only"
            />

            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                isCard ? "border-blue bg-white" : "border-gray-4 bg-white"
              }`}
            >
              {isCard && <span className="h-2.5 w-2.5 rounded-full bg-blue" />}
            </span>

            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-gray-3">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="5"
                  width="18"
                  height="14"
                  rx="2.5"
                  stroke="#4F46E5"
                  strokeWidth="1.7"
                />
                <path d="M3 10H21" stroke="#4F46E5" strokeWidth="1.7" />
                <path
                  d="M7 15H10"
                  stroke="#4F46E5"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </span>

            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-dark">
                Credit / Debit Card
              </span>
              <span className="mt-1 block text-sm text-gray-5">
                Pay securely online using your card.
              </span>

              <span className="mt-2 flex flex-wrap items-center gap-2">
                <span className="rounded border border-gray-3 bg-white px-2 py-1 text-xs font-bold text-[#1A1F71]">
                  VISA
                </span>
                <span className="rounded border border-gray-3 bg-white px-2 py-1 text-xs font-bold text-[#EB001B]">
                  Mastercard
                </span>
              </span>
            </span>
          </label>

          {isCard && (
            <div className="border-t border-blue/20 px-4 pb-4 pt-4 sm:px-5">
              <div className="rounded-lg border border-gray-3 bg-white p-4">
                <div className="flex items-center gap-2">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M7 10V7a5 5 0 0 1 10 0v3"
                      stroke="#4F46E5"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <rect
                      x="5"
                      y="10"
                      width="14"
                      height="11"
                      rx="2"
                      stroke="#4F46E5"
                      strokeWidth="1.8"
                    />
                    <circle cx="12" cy="15" r="1.3" fill="#4F46E5" />
                  </svg>

                  <h4 className="font-semibold text-dark">
                    Secure card payment
                  </h4>
                </div>

                <p className="mt-2 text-sm leading-6 text-gray-5">
                  Your card details are encrypted and securely processed by
                  Stripe. They are never stored on our servers.
                </p>
              <div className="mt-4 flex items-center justify-between rounded-lg bg-[#F8F9FC] p-3">
                <span className="text-sm font-medium text-gray-5">
                  Total amount to pay
                </span>

                <span className="text-lg font-bold text-dark">
                  ${amount.toFixed(2)}
                </span>
              </div>
                <div className="mt-4">
                  {clientSecret ? (
                    <Elements
                      key={clientSecret}
                      stripe={stripePromise}
                      options={{
                        clientSecret,
                        appearance: {
                          theme: "stripe",
                          variables: {
                            colorPrimary: "#4F46E5",
                            borderRadius: "8px",
                          },
                        },
                      }}
                    >
                      <StripeCardPayment
                        paymentCompleted={paymentCompleted}
                        paymentProcessing={paymentProcessing}
                        onPaymentSuccess={onPaymentSuccess}
                        onPaymentProcessing={onPaymentProcessing}
                        onRegisterPaymentHandler={onRegisterPaymentHandler}
                      />
                    </Elements>
                  ) : (
                    <div className="rounded-lg border border-dashed border-gray-3 bg-[#F8F9FC] p-4 text-center">
                      <p className="text-sm font-medium text-dark">
                        Preparing secure card form...
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-gray-5">
                  <span className="text-green-600">✓</span>
                  Secure payment powered by Stripe
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentMethod;
