import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { useLogin } from "@workspace/api-client-react";
import { Button, Input, Card } from "@/components/ui";
import { Mail, Lock, MessageCircle } from "lucide-react";
import { motion } from "framer-motion";

export function Login() {
  const [, setLocation] = useLocation();
  const loginMutation = useLogin();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await loginMutation.mutateAsync({ data: formData });
      setLocation("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Failed to login. Check credentials.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-sidebar">
      {/* Background Image overlay */}
      <div className="absolute inset-0 z-0 opacity-40 mix-blend-screen">
        <img src={`${import.meta.env.BASE_URL}images/auth-bg.png`} alt="Background" className="w-full h-full object-cover" />
      </div>
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
        className="w-full max-w-md p-4 relative z-10"
      >
        <Card className="p-8 border-sidebar-border bg-sidebar/80 backdrop-blur-xl shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-primary/20">
              <MessageCircle className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl font-display font-bold text-white">Welcome Back</h1>
            <p className="text-sidebar-foreground/60 mt-2">Sign in to your WaSaaS workspace</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 text-sm bg-destructive/10 text-destructive border border-destructive/20 rounded-xl">
                {error}
              </div>
            )}
            
            <div className="space-y-1">
              <label className="text-sm font-medium text-sidebar-foreground/80">Email Address</label>
              <Input 
                type="email" 
                required 
                icon={<Mail className="w-4 h-4" />}
                className="bg-sidebar-accent border-sidebar-border text-white placeholder:text-sidebar-foreground/40"
                placeholder="name@company.com"
                value={formData.email}
                onChange={e => setFormData(p => ({ ...p, email: e.target.value }))}
              />
            </div>
            
            <div className="space-y-1">
              <label className="text-sm font-medium text-sidebar-foreground/80">Password</label>
              <Input 
                type="password" 
                required 
                icon={<Lock className="w-4 h-4" />}
                className="bg-sidebar-accent border-sidebar-border text-white placeholder:text-sidebar-foreground/40"
                placeholder="••••••••"
                value={formData.password}
                onChange={e => setFormData(p => ({ ...p, password: e.target.value }))}
              />
            </div>

            <Button type="submit" className="w-full mt-6" size="lg" isLoading={loginMutation.isPending}>
              Sign In to Dashboard
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-sidebar-foreground/60">
            Don't have an account?{" "}
            <Link href="/register" className="text-primary hover:underline font-medium">Create workspace</Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
