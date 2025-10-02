"use client";

import { useState, useEffect } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  FormControl,
  FormControlLabel,
  ListItem,
  ListItemButton,
  ListItemText,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CreditCard, AccountBalance, AccountBalanceWallet } from "@mui/icons-material";
import PaymentIcon from "@mui/icons-material/Payment";
import { useAuth } from "@/context/AuthContext";
import { useRouter, useSearchParams } from "next/navigation";
import { paymentService } from "@/api/services/payment"; // your backend payment API

type PaymentMethod = "card" | "upi" | "netbanking" | "wallet";

export default function PaymentPage() {
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [auctionDetails, setAuctionDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const { token } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const auctionIdParam = searchParams.get("auctionId");

  useEffect(() => {
    const fetchPaymentDetails = async () => {
      if (!token) {
        router.push("/buyer-login-app?role=buyer");
        return;
      }
      if (!auctionIdParam) {
        alert("Invalid auction ID");
        router.push("/");
        return;
      }

      try {
        const auctionId = Number(auctionIdParam);
        const response = await paymentService.createPaymentRequest(auctionId, token);
        setAuctionDetails(response); // expects { item, finalBid, auctionFee, shipping, totalPayment }
      } catch (err: any) {
        console.error(err);
        alert(err?.response?.data?.error || "Failed to fetch payment details");
      } finally {
        setLoading(false);
      }
    };

    fetchPaymentDetails();
  }, [auctionIdParam, token, router]);

  if (loading) {
    return <Typography sx={{ textAlign: "center", mt: 10 }}>Loading payment details...</Typography>;
  }

  if (!auctionDetails) {
    return <Typography sx={{ textAlign: "center", mt: 10 }}>No payment details found.</Typography>;
  }

  return (
    <Container
      maxWidth="xl"
      sx={{
        bgcolor: "white",
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        p: 3,
        color: "black",
      }}
    >
      <Card
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          width: "100%",
          maxWidth: "lg",
          bgcolor: "white",
          borderRadius: 4,
          boxShadow: 3,
          p: 0,
        }}
      >
        {/* Left Side: Payment Methods */}
        <Box
          sx={{
            flex: { xs: "1", md: "0.4" },
            p: 4,
            borderRight: { md: "1px solid #e0e0e0" },
            borderBottom: { xs: "1px solid #e0e0e0", md: "none" },
            bgcolor: "white",
          }}
        >
          <Typography variant="h5" fontWeight="bold" gutterBottom sx={{ color: "blue" }}>
            Choose Payment Method
          </Typography>
          <Stack spacing={2} component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {["card", "upi", "netbanking", "wallet"].map((m) => {
              const icons: Record<string, JSX.Element> = {
                card: <CreditCard sx={{ mr: 2, color: method === "card" ? "blue" : "black" }} />,
                upi: <PaymentIcon sx={{ mr: 2, color: method === "upi" ? "blue" : "black" }} />,
                netbanking: <AccountBalance sx={{ mr: 2, color: method === "netbanking" ? "blue" : "black" }} />,
                wallet: <AccountBalanceWallet sx={{ mr: 2, color: method === "wallet" ? "blue" : "black" }} />,
              };
              const labels: Record<string, string> = {
                card: "Credit / Debit Card",
                upi: "UPI",
                netbanking: "Netbanking",
                wallet: "Wallets",
              };
              return (
                <ListItem
                  key={m}
                  disablePadding
                  onClick={() => setMethod(m as PaymentMethod)}
                  sx={{
                    borderRadius: 2,
                    border: method === m ? "2px solid blue" : "2px solid transparent",
                    bgcolor: method === m ? "#e3f2fd" : "transparent",
                    transition: "background-color 0.3s, border-color 0.3s",
                    "&:hover": { bgcolor: "#e3f2fd" },
                  }}
                >
                  <ListItemButton sx={{ borderRadius: 2 }}>
                    {icons[m]}
                    <ListItemText primary={labels[m]} />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </Stack>
        </Box>

        {/* Right Side: Details & Summary */}
        <Box sx={{ flex: { xs: "1", md: "0.6" }, p: 4, bgcolor: "white" }}>
          <Box mb={4}>
            <Typography variant="h5" fontWeight="bold" gutterBottom sx={{ color: "blue" }}>
              Payment Summary
            </Typography>
            <Stack spacing={1} sx={{ color: "black" }}>
              {["item", "finalBid", "auctionFee", "shipping"].map((key) => (
                <Box display="flex" justifyContent="space-between" key={key}>
                  <Typography>
                    {key === "item"
                      ? "Winning Item"
                      : key === "finalBid"
                      ? "Final Bid Amount"
                      : key === "auctionFee"
                      ? "Auction Fee"
                      : "Shipping"}
                  </Typography>
                  <Typography fontWeight="fontWeightSemiBold">
                    {key === "item" ? auctionDetails.item : `₹${auctionDetails[key]}`}
                  </Typography>
                </Box>
              ))}
              <Box
                display="flex"
                justifyContent="space-between"
                sx={{ borderTop: "1px solid #e0e0e0", pt: 2, mt: 2 }}
              >
                <Typography variant="h6" fontWeight="bold" sx={{ color: "black" }}>
                  Total Payment
                </Typography>
                <Typography variant="h6" fontWeight="bold" sx={{ color: "black" }}>
                  ₹{auctionDetails.totalPayment}
                </Typography>
              </Box>
            </Stack>
          </Box>

          <Card sx={{ bgcolor: "white", borderRadius: 2, border: "1px solid #e0e0e0", boxShadow: 6 }}>
            <CardContent>
              <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 3 }}>
                {/* Payment method forms */}
                {method === "card" && (
                  <Stack spacing={2}>
                    <Typography variant="h6" fontWeight="bold" sx={{ color: "black" }}>
                      Pay with Card
                    </Typography>
                    <TextField fullWidth variant="outlined" placeholder="Card Number" />
                    <Stack direction="row" spacing={2}>
                      <TextField fullWidth variant="outlined" placeholder="Expiry (MM/YY)" />
                      <TextField fullWidth variant="outlined" placeholder="CVV" />
                    </Stack>
                    <TextField fullWidth variant="outlined" placeholder="Cardholder Name" />
                  </Stack>
                )}
                {method === "upi" && (
                  <Stack spacing={2}>
                    <Typography variant="h6" fontWeight="bold" sx={{ color: "black" }}>
                      Pay with UPI
                    </Typography>
                    <TextField fullWidth variant="outlined" placeholder="Enter UPI ID (e.g. name@upi)" />
                  </Stack>
                )}
                {method === "netbanking" && (
                  <Stack spacing={2}>
                    <Typography variant="h6" fontWeight="bold" sx={{ color: "black" }}>
                      Netbanking
                    </Typography>
                    <FormControl fullWidth>
                      <TextField select fullWidth label="Select Bank" variant="outlined" defaultValue="" SelectProps={{ native: true }}>
                        <option value="" disabled hidden>Select Bank</option>
                        <option value="SBI">State Bank of India (SBI)</option>
                        <option value="HDFC">HDFC Bank</option>
                        <option value="ICICI">ICICI Bank</option>
                        <option value="AXIS">Axis Bank</option>
                      </TextField>
                    </FormControl>
                  </Stack>
                )}
                {method === "wallet" && (
                  <Stack spacing={2}>
                    <Typography variant="h6" fontWeight="bold" sx={{ color: "black" }}>
                      Wallets
                    </Typography>
                    <RadioGroup row name="wallet-radio-buttons-group">
                      <FormControlLabel value="Paytm" control={<Radio />} label="Paytm" />
                      <FormControlLabel value="Amazon Pay" control={<Radio />} label="Amazon Pay" />
                      <FormControlLabel value="Mobikwik" control={<Radio />} label="Mobikwik" />
                    </RadioGroup>
                  </Stack>
                )}

                <Button
                  variant="contained"
                  sx={{ mt: 3, py: 2, borderRadius: 2, bgcolor: "blue", "&:hover": { bgcolor: "darkblue" }, boxShadow: 3 }}
                  disabled={!auctionDetails.totalPayment}
                  onClick={() => {
                    alert("Redirecting to payment gateway...");
                  }}
                >
                  Pay ₹{auctionDetails.totalPayment}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Card>
    </Container>
  );
}
