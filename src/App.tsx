import { useState } from "react"
import { useAtmCore } from "./hooks/useAtmCore"
import { ParticleTextEffect } from "./components/ui/particle-text-effect"
import ShaderBackground from "./components/ui/shader-background"
import { GlowCard } from "./components/ui/spotlight-card"
import { RainbowButton } from "./components/ui/rainbow-borders-button"
import { motion, AnimatePresence } from "framer-motion"
import {
  LogOut,
  Download,
  Upload,
  RefreshCw,
  FileText,
  CheckCircle2,
  Terminal,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  Hexagon
} from "lucide-react"

type ViewState =
  | "landing"
  | "auth"
  | "dashboard"
  | "deposit"
  | "withdraw"
  | "transfer"
  | "statement"
  | "success"

interface ToastProps {
  message: string
  type: "success" | "error" | "info"
}

export default function App() {
  const atm = useAtmCore()
  const [view, setView] = useState<ViewState>("landing")

  // Auth State
  const [isLoginMode, setIsLoginMode] = useState(true)
  const [accNum, setAccNum] = useState("")
  const [pin, setPin] = useState("")
  const [newName, setNewName] = useState("")

  // Transaction State
  const [amount, setAmount] = useState("")
  const [toAccNum, setToAccNum] = useState("")

  const [errorMsg, setErrorMsg] = useState("")
  const [successDetails, setSuccessDetails] = useState({ title: "", message: "", balance: undefined as number | undefined })
  const [toast, setToast] = useState<ToastProps | null>(null)

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  const handleNav = (v: ViewState) => {
    setErrorMsg("")
    setAmount("")
    setToAccNum("")
    setView(v)
  }

  const handleAuth = () => {
    if (isLoginMode) {
      if (!accNum || !pin) return setErrorMsg("Please fill all fields")
      const res = atm.login(accNum, pin)
      if (!res.ok) return setErrorMsg(res.err || "Login Failed")
      showToast(`Authentication Successful. Identity Confirmed.`, "success")
      handleNav("dashboard")
    } else {
      if (!newName || !accNum || !pin) return setErrorMsg("Please fill all fields")
      const res = atm.createAccount(accNum, pin, newName)
      if (!res.ok) return setErrorMsg(res.err || "Account Creation Failed")
      showToast("Account Created. Logging you in...", "success")
      atm.login(accNum, pin)
      handleNav("dashboard")
    }
  }

  const handleDeposit = () => {
    const amt = parseFloat(amount)
    if (isNaN(amt) || amt <= 0) return setErrorMsg("Enter a valid amount")
    const res = atm.deposit(amt)
    if (!res.ok) return setErrorMsg(res.err || "Deposit Failed")
    setSuccessDetails({
      title: "FUNDS SECURED",
      message: `₹${amt.toLocaleString("en-IN", { minimumFractionDigits: 2 })} has been deposited to your account.`,
      balance: res.balance
    })
    handleNav("success")
  }

  const handleWithdraw = () => {
    const amt = parseFloat(amount)
    if (isNaN(amt) || amt <= 0) return setErrorMsg("Enter a valid amount")
    const res = atm.withdraw(amt)
    if (!res.ok) return setErrorMsg(res.err || "Withdrawal Failed")
    setSuccessDetails({
      title: "WITHDRAWAL AUTHORIZED",
      message: `₹${amt.toLocaleString("en-IN", { minimumFractionDigits: 2 })} dispensed successfully.`,
      balance: res.balance
    })
    handleNav("success")
  }

  const handleTransfer = () => {
    const amt = parseFloat(amount)
    if (!toAccNum) return setErrorMsg("Enter destination account number")
    if (isNaN(amt) || amt <= 0) return setErrorMsg("Enter a valid amount")
    const res = atm.transfer(toAccNum, amt)
    if (!res.ok) return setErrorMsg(res.err || "Transfer Failed")
    setSuccessDetails({
      title: "TRANSFER COMPLETE",
      message: `₹${amt.toLocaleString("en-IN", { minimumFractionDigits: 2 })} transferred to account ${toAccNum}.`,
      balance: res.balance
    })
    handleNav("success")
  }

  const handleLogout = () => {
    atm.logout()
    setAccNum("")
    setPin("")
    setView("landing")
    showToast("Logged out successfully", "info")
  }

  const ErrorAlert = () => errorMsg ? (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2 p-3 mt-4 text-sm text-red-400 border border-red-500/30 bg-red-500/10 rounded-lg backdrop-blur-sm">
      <AlertCircle className="w-4 h-4" />
      <span>{errorMsg}</span>
    </motion.div>
  ) : null

  const fadeVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } },
    exit: { opacity: 0, y: -20, transition: { duration: 0.4 } }
  }

  // ════════ L A N D I N G   P A G E ════════
  if (view === "landing") {
    return (
      <div className="relative flex flex-col items-center justify-center w-full min-h-screen overflow-hidden bg-black text-slate-100">
        <div className="absolute inset-0 z-0 opacity-100 pointer-events-none">
          <ParticleTextEffect words={["NEXUS ATM"]} />
        </div>

        <div className="z-10 flex flex-col items-center justify-center gap-12 mt-[40vh]">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5, duration: 1 }}
            className="text-center"
          >
            <p className="mt-2 text-sm tracking-[0.3em] uppercase text-cyan-400/80 mb-4">
              ATM Simulation using Singly Linked List
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1, duration: 0.8 }}
          >
            <RainbowButton onClick={() => handleNav("auth")} className="text-lg px-12 py-5 uppercase tracking-widest">
              Establish Connection <ArrowRight className="w-5 h-5 ml-2" />
            </RainbowButton>
          </motion.div>
        </div>
      </div>
    )
  }

  // ════════ M A I N   A P P   (ShaderBackground) ════════
  return (
    <>
      <ShaderBackground />
      {/* GLOBAL TOAST */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`fixed top-8 right-8 z-50 px-6 py-4 rounded-xl border shadow-2xl flex items-center gap-3 backdrop-blur-md ${
              toast.type === "success" ? "bg-green-950/40 border-green-500/30 text-green-400" :
              toast.type === "error" ? "bg-red-950/40 border-red-500/30 text-red-400" :
              "bg-blue-950/40 border-blue-500/30 text-blue-400"
            }`}>
            {toast.type === "success" && <CheckCircle2 className="w-5 h-5" />}
            {toast.type === "error" && <AlertCircle className="w-5 h-5" />}
            {toast.type === "info" && <Terminal className="w-5 h-5" />}
            <span className="font-semibold tracking-wide">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="w-full min-h-screen text-slate-100 font-sans selection:bg-cyan-500/30">

        {/* HEADER */}
        {view !== "auth" && (
          <motion.header
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-7xl mx-auto p-6 flex items-center justify-between"
          >
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => handleNav("dashboard")}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.3)]">
                <Hexagon className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-2xl font-black tracking-widest text-white">NEXUS</span>
                <p className="text-[10px] text-cyan-400/60 tracking-widest uppercase -mt-1">Singly Linked List ATM</p>
              </div>
            </div>

            <div className="flex items-center gap-6">
              <div className="hidden md:flex items-center gap-2 px-4 py-2 rounded-full bg-cyan-500/10 border border-cyan-500/20 backdrop-blur-sm">
                <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse"></div>
                <span className="text-xs font-bold tracking-widest text-cyan-400">NETWORK ONLINE</span>
              </div>
              <button onClick={handleLogout} className="flex items-center gap-2 text-zinc-400 hover:text-red-400 transition-colors uppercase text-sm font-bold tracking-wider">
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          </motion.header>
        )}

        <main className="w-full max-w-7xl mx-auto p-6 flex-1 flex flex-col justify-center min-h-[80vh]">
          <AnimatePresence mode="wait">

            {/* ════════ A U T H   P A G E ════════ */}
            {view === "auth" && (
              <motion.div key="auth" variants={fadeVariants} initial="hidden" animate="visible" exit="exit" className="w-full max-w-md mx-auto">
                <GlowCard customSize className="w-full p-8 md:p-10 border border-white/10 bg-black/40">
                  <div className="text-center mb-10">
                    <Terminal className="w-12 h-12 mx-auto text-cyan-400 mb-6 drop-shadow-[0_0_15px_rgba(34,211,238,0.5)]" />
                    <h2 className="text-3xl font-black tracking-widest text-white uppercase">
                      {isLoginMode ? "Identity Verification" : "Initialize Identity"}
                    </h2>
                    <p className="text-zinc-400 mt-2 tracking-wide text-sm">ATM Simulation using Singly Linked List</p>
                  </div>

                  <div className="space-y-5">
                    {!isLoginMode && (
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold tracking-widest text-zinc-400 uppercase">Full Name</label>
                        <input type="text" value={newName} onChange={e => { setNewName(e.target.value); setErrorMsg("") }} placeholder="JOHN DOE" className="w-full px-5 py-4 bg-zinc-900/50 border border-zinc-800 rounded-xl text-lg text-white placeholder-zinc-700 focus:outline-none focus:border-cyan-500 focus:bg-zinc-900 transition-all backdrop-blur-sm" />
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold tracking-widest text-zinc-400 uppercase">Account Number (12 digits)</label>
                      <input type="number" value={accNum} onChange={e => { setAccNum(e.target.value); setErrorMsg("") }} placeholder="100000000001" className="w-full px-5 py-4 bg-zinc-900/50 border border-zinc-800 rounded-xl text-lg text-white placeholder-zinc-700 focus:outline-none focus:border-cyan-500 focus:bg-zinc-900 transition-all font-mono backdrop-blur-sm" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold tracking-widest text-zinc-400 uppercase">PIN (6 digits)</label>
                      <input type="password" value={pin} onChange={e => { setPin(e.target.value); setErrorMsg("") }} maxLength={6} placeholder="••••••" className="w-full px-5 py-4 bg-zinc-900/50 border border-zinc-800 rounded-xl text-lg text-white placeholder-zinc-700 focus:outline-none focus:border-cyan-500 focus:bg-zinc-900 transition-all font-mono tracking-[0.3em] backdrop-blur-sm" />
                    </div>

                    <ErrorAlert />

                    <div className="pt-6">
                      <RainbowButton onClick={handleAuth} className="w-full py-4 text-sm tracking-widest uppercase">
                        {isLoginMode ? "Authenticate" : "Deploy Identity"}
                      </RainbowButton>
                    </div>
                  </div>

                  <div className="mt-8 text-center">
                    <button onClick={() => setIsLoginMode(!isLoginMode)} className="text-sm font-medium text-cyan-500 hover:text-cyan-400 transition-colors tracking-wide underline decoration-cyan-500/30 underline-offset-4">
                      {isLoginMode ? "Need a new account? Create one." : "Already registered? Authenticate."}
                    </button>
                  </div>
                </GlowCard>
              </motion.div>
            )}

            {/* ════════ D A S H B O A R D   P A G E ════════ */}
            {view === "dashboard" && atm.currentAccount && (
              <motion.div key="dashboard" variants={fadeVariants} initial="hidden" animate="visible" exit="exit" className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

                {/* Left Column: Identity & Balance */}
                <div className="lg:col-span-5 space-y-8">
                  <GlowCard customSize glowColor="purple" className="w-full p-8 border border-white/5 bg-black/40">
                    <p className="text-sm font-bold tracking-[0.2em] text-cyan-500 mb-2">ACTIVE IDENTITY</p>
                    <h2 className="text-4xl font-black text-white uppercase mb-8">{atm.currentAccount.ownerName}</h2>

                    <div className="p-6 rounded-2xl bg-gradient-to-br from-zinc-900/80 to-black border border-white/5 backdrop-blur-xl relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-3xl -mr-10 -mt-10 group-hover:bg-cyan-500/20 transition-all"></div>
                      <p className="text-zinc-400 text-sm font-bold tracking-widest mb-2">AVAILABLE BALANCE</p>
                      <div className="text-[34px] xl:text-[42px] font-black text-white tracking-tight font-mono whitespace-normal break-words max-w-full leading-none">
                        <span className="text-cyan-500 mr-2">₹</span>
                        {atm.currentAccount.balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </div>
                      <div className="mt-6 flex items-center gap-4 text-sm font-mono text-zinc-500">
                        <span className="px-3 py-1 bg-white/5 rounded-md">ACC {atm.currentAccount.accountNumber}</span>
                        <span className="px-3 py-1 bg-green-500/10 text-green-400 rounded-md">ACTIVE</span>
                      </div>
                    </div>
                  </GlowCard>

                  {/* Recent Transactions */}
                  <GlowCard customSize glowColor="blue" className="w-full p-8 border border-white/5 bg-black/40 h-auto">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-sm font-bold tracking-[0.2em] text-zinc-400">RECENT TRANSACTIONS</h3>
                      <button onClick={() => handleNav("statement")} className="text-xs font-bold text-cyan-500 hover:text-cyan-400 tracking-wider">VIEW ALL</button>
                    </div>
                    <div className="space-y-4">
                      {atm.getTransactions().slice(0, 3).map((t: any, i: number) => {
                        const isCredit = t.amount >= 0;
                        return (
                          <div key={i} className="flex justify-between items-center p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                            <span className="text-sm font-medium text-zinc-300">{t.description}</span>
                            <span className={`font-mono font-bold ${isCredit ? 'text-cyan-400' : 'text-white'}`}>
                              {isCredit ? '+' : ''}₹{Math.abs(t.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        )
                      })}
                      {atm.getTransactions().length === 0 && (
                        <div className="text-center p-8 text-zinc-600 font-mono text-sm border border-dashed border-white/5 rounded-xl">NO TRANSACTIONS FOUND</div>
                      )}
                    </div>
                  </GlowCard>
                </div>

                {/* Right Column: Actions Grid */}
                <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[
                    { id: "deposit",   icon: Download,  label: "DEPOSIT",                  desc: "Add funds to your account",      color: "text-green-400",  glow: "green"  },
                    { id: "withdraw",  icon: Upload,    label: "WITHDRAW",                  desc: "Withdraw physical currency",     color: "text-rose-400",   glow: "red"    },
                    { id: "transfer",  icon: RefreshCw, label: "TRANSFER TO ANOTHER ACCOUNT", desc: "Send funds to another account",  color: "text-blue-400",   glow: "blue"   },
                    { id: "statement", icon: FileText,  label: "TRANSACTION HISTORY",       desc: "View full transaction history",  color: "text-purple-400", glow: "purple" },
                  ].map((item) => (
                    <GlowCard
                      key={item.id}
                      customSize
                      glowColor={item.glow as any}
                      className="w-full aspect-[4/3] p-8 border border-white/5 bg-black/40 cursor-pointer group hover:border-white/20 transition-all duration-500"
                    >
                      <div className="flex flex-col h-full bg-transparent" onClick={() => handleNav(item.id as ViewState)}>
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center bg-white/5 border border-white/10 mb-auto group-hover:scale-110 transition-transform duration-500 ${item.color}`}>
                          <item.icon className="w-7 h-7" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-white mb-2 tracking-wide leading-tight">{item.label}</h3>
                          <p className="text-sm text-zinc-500 tracking-wide">{item.desc}</p>
                        </div>
                      </div>
                    </GlowCard>
                  ))}
                </div>
              </motion.div>
            )}

            {/* ════════ A C T I O N   P A G E S ════════ */}
            {["deposit", "withdraw", "transfer"].includes(view) && (
              <motion.div key="action" variants={fadeVariants} initial="hidden" animate="visible" exit="exit" className="w-full max-w-2xl mx-auto">
                <button onClick={() => handleNav("dashboard")} className="flex items-center gap-2 text-zinc-400 hover:text-white mb-8 transition-colors group">
                  <ChevronLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                  <span className="tracking-widest text-sm font-bold uppercase">Return to Dashboard</span>
                </button>

                <GlowCard customSize className="w-full p-8 md:p-12 border border-white/10 bg-black/40">
                  <h2 className="text-3xl font-black text-white uppercase tracking-widest mb-2">
                    {view === "deposit" ? "Deposit" : view === "withdraw" ? "Withdraw" : "Transfer to Another Account"}
                  </h2>
                  <p className="text-zinc-500 text-sm tracking-wide mb-10">
                    Current Balance: <span className="font-mono text-cyan-400">₹{atm.currentAccount?.balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                  </p>

                  <div className="space-y-8">
                    {view === "transfer" && (
                      <div className="space-y-2">
                        <label className="text-xs font-bold tracking-widest text-zinc-400 uppercase">Destination Account Number (12 digits)</label>
                        <input type="number" value={toAccNum} onChange={e => { setToAccNum(e.target.value); setErrorMsg("") }} placeholder="Enter 12-digit account number" className="w-full px-6 py-5 bg-zinc-900/60 border border-zinc-700/50 rounded-2xl text-xl text-white focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 font-mono transition-all backdrop-blur-md" />
                      </div>
                    )}

                    <div className="space-y-2">
                      <label className="text-xs font-bold tracking-widest text-zinc-400 uppercase">Amount (₹)</label>
                      <input type="number" value={amount} onChange={e => { setAmount(e.target.value); setErrorMsg("") }} placeholder="0.00" className="w-full px-6 py-6 bg-zinc-900/60 border border-zinc-700/50 rounded-2xl text-4xl text-cyan-400 placeholder-zinc-800 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 font-mono transition-all backdrop-blur-md" />
                    </div>

                    {(view === "deposit" || view === "withdraw") && (
                      <div className="grid grid-cols-4 gap-3">
                        {[1000, 2000, 5000, 10000].map(val => (
                          <button key={val} onClick={() => setAmount(val.toString())} className="py-3 text-sm font-bold tracking-wider transition-colors border rounded-xl border-white/5 bg-white/5 hover:bg-white/10 text-zinc-300">
                            ₹{val.toLocaleString()}
                          </button>
                        ))}
                      </div>
                    )}

                    <ErrorAlert />

                    <div className="pt-8">
                      <RainbowButton
                        onClick={view === "deposit" ? handleDeposit : view === "withdraw" ? handleWithdraw : handleTransfer}
                        className="w-full py-5 text-lg tracking-widest uppercase"
                      >
                        Confirm Authorization
                      </RainbowButton>
                    </div>
                  </div>
                </GlowCard>
              </motion.div>
            )}

            {/* ════════ S T A T E M E N T   P A G E ════════ */}
            {view === "statement" && (
              <motion.div key="statement" variants={fadeVariants} initial="hidden" animate="visible" exit="exit" className="w-full max-w-4xl mx-auto">
                <button onClick={() => handleNav("dashboard")} className="flex items-center gap-2 text-zinc-400 hover:text-white mb-8 transition-colors group">
                  <ChevronLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                  <span className="tracking-widest text-sm font-bold uppercase">Return to Dashboard</span>
                </button>

                <h2 className="text-3xl font-black text-white uppercase tracking-widest mb-8 flex items-center gap-4">
                  <FileText className="w-8 h-8 text-cyan-400" /> Transaction History
                </h2>

                <div className="space-y-4">
                  {atm.getTransactions().length === 0 ? (
                    <div className="py-20 text-center text-zinc-500 border border-dashed border-white/10 rounded-3xl bg-black/20 backdrop-blur-md text-lg tracking-widest uppercase">
                      No Transactions Found
                    </div>
                  ) : (
                    atm.getTransactions().map((t: any, i: number) => {
                      const isCredit = t.amount >= 0;
                      return (
                        <GlowCard key={i} customSize glowColor={isCredit ? "cyan" : "purple"} className="w-full p-6 border border-white/5 bg-black/40 flex flex-row justify-between items-center group hover:bg-black/60 transition-all">
                          <div>
                            <span className="text-lg font-bold text-zinc-200 tracking-wide block">{t.description}</span>
                            <span className="text-xs text-zinc-500 font-mono tracking-widest uppercase mt-1 block">
                              {t.timestamp ? new Date(t.timestamp).toLocaleString("en-IN") : ""}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className={`text-2xl font-mono font-black ${isCredit ? 'text-cyan-400' : 'text-white'}`}>
                              {isCredit ? '+' : '-'}₹{Math.abs(t.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </span>
                            <div className="text-sm text-zinc-500 font-mono mt-1">
                              Bal: ₹{t.balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </div>
                          </div>
                        </GlowCard>
                      )
                    })
                  )}
                </div>
              </motion.div>
            )}

            {/* ════════ S U C C E S S   P A G E ════════ */}
            {view === "success" && (
              <motion.div key="success" variants={fadeVariants} initial="hidden" animate="visible" exit="exit" className="w-full max-w-lg mx-auto text-center">
                <GlowCard customSize glowColor="green" className="w-full p-12 border border-green-500/20 bg-black/40 flex flex-col items-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", bounce: 0.5, delay: 0.2 }}
                  >
                    <CheckCircle2 className="w-24 h-24 mb-8 text-green-400 drop-shadow-[0_0_20px_rgba(74,222,128,0.5)] mx-auto" />
                  </motion.div>
                  <h2 className="mb-4 text-3xl font-black tracking-widest text-white uppercase">{successDetails.title}</h2>
                  <p className="mb-10 text-zinc-400 text-lg leading-relaxed tracking-wide">{successDetails.message}</p>

                  {successDetails.balance !== undefined && (
                    <div className="py-6 w-full mb-10 border-t border-b border-white/10 bg-white/5 backdrop-blur-md">
                      <p className="text-sm text-zinc-400 font-bold tracking-[0.2em] mb-2 uppercase">Updated Balance</p>
                      <p className="text-4xl font-black text-cyan-400 font-mono">₹{successDetails.balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</p>
                    </div>
                  )}

                  <RainbowButton onClick={() => handleNav("dashboard")} className="w-full py-4 tracking-widest uppercase">
                    Return to Dashboard
                  </RainbowButton>
                </GlowCard>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>
    </>
  )
}
