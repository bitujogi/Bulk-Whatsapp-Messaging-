import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { useRegister } from "@workspace/api-client-react";
import { Button, Input, Card } from "@/components/ui";
import { Mail, Lock, User, Building2, Phone, MessageCircle } from "lucide-react";
import { motion } from "framer-motion";

export function Register() {
  const [, setLocation] = useLocation();
  const registerMutation = useRegister();
  const [formData, setFormData] = useState({ name: "", email: "", password: "", company_name: "", phone: "" });
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await registerMutation.mutateAsync({ data: formData });
      setLocation("/dashboard");
    } catch (err: any) {
      setError(err?.message || "Registration failed. Please check inputs.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-sidebar py-12">
      <div className="absolute inset-0 z-0 opacity-40 mix-blend-screen">
        <img src={`${import.meta.env.BASE_URL}images/auth-bg.png`} alt="Background" className="w-full h-full object-cover" />
      </div>
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}
        className="w-full max-w-lg p-4 relative z-10"
      >
        <Card className="p-8 border-sidebar-border bg-sidebar/80 backdrop-blur-xl shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-primary/20">
              <MessageCircle className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-3xl font-display font-bold text-white">Create Workspace</h1>
            <p className="text-sidebar-foreground/60 mt-2">Start sending bulk messages today</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 text-sm bg-destructive/10 text-destructive border border-destructive/20 rounded-xl">
                {error}
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium text-sidebar-foreground/80">Full Name</label>
                <Input 
                  required icon={<User className="w-4 h-4" />} 
                  className="bg-sidebar-accent border-sidebar-border text-white"
                  value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-sidebar-foreground/80">Company Name</label>
                <Input 
                  required icon={<Building2 className="w-4 h-4" />} 
                  className="bg-sidebar-accent border-sidebar-border text-white"
                  value={formData.company_name} onChange={e => setFormData(p => ({ ...p, company_name: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-sidebar-foreground/80">Email Address</label>
              <Input 
                type="email" required icon={<Mail className="w-4 h-4" />} 
                className="bg-sidebar-accent border-sidebar-border text-white"
                value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-sidebar-foreground/80">Phone Number (Optional)</label>
              <Input 
                icon={<Phone className="w-4 h-4" />} 
                className="bg-sidebar-accent border-sidebar-border text-white"
                value={formData.phone} onChange={e => setFormData(p => ({ ...p, phone: e.target.value }))}
              />
            </div>
            
            <div className="space-y-1">
              <label className="text-sm font-medium text-sidebar-foreground/80">Password</label>
              <Input 
                type="password" required minLength={6} icon={<Lock className="w-4 h-4" />} 
                className="bg-sidebar-accent border-sidebar-border text-white"
                value={formData.password} onChange={e => setFormData(p => ({ ...p, password: e.target.value }))}
              />
            </div>

            <Button type="submit" className="w-full mt-6" size="lg" isLoading={registerMutation.isPending}>
              Create Account
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-sidebar-foreground/60">
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:underline font-medium">Sign in</Link>
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
