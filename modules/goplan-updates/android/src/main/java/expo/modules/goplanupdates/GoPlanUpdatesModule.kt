package expo.modules.goplanupdates

import android.app.AlertDialog
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class GoPlanUpdatesModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var manager: AppUpdateManager? = null
  private var checking = false
  private var dialog: AlertDialog? = null
  private var postponedUntil = 0L
  private val listener = InstallStateUpdatedListener { state ->
    if (state.installStatus() == InstallStatus.DOWNLOADED) main.post { offerRestart() }
  }

  override fun definition() = ModuleDefinition {
    Name("GoPlanUpdates")
    Function("check") {
      main.post { checkPlay() }
      Unit
    }
    OnDestroy {
      main.post {
        manager?.unregisterListener(listener)
        manager = null
        dialog?.dismiss()
      }
    }
  }

  private fun activeActivity() = appContext.currentActivity?.takeIf {
    !it.isFinishing && !it.isDestroyed && it.hasWindowFocus()
  }

  private fun checkPlay() {
    val activity = activeActivity() ?: return
    if (checking) return
    val play = manager ?: AppUpdateManagerFactory.create(activity.applicationContext).also {
      it.registerListener(listener)
      manager = it
    }
    checking = true
    play.appUpdateInfo.addOnCompleteListener { task ->
      checking = false
      if (manager !== play || !task.isSuccessful) return@addOnCompleteListener
      val info = task.result
      if (info.installStatus() == InstallStatus.DOWNLOADED) {
        offerRestart()
        return@addOnCompleteListener
      }
      val current = activeActivity() ?: return@addOnCompleteListener
      val options = AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build()
      if (info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE ||
          !info.isUpdateTypeAllowed(options)) return@addOnCompleteListener
      val prefs = current.getSharedPreferences("goplan_play", Context.MODE_PRIVATE)
      val code = info.availableVersionCode()
      val now = System.currentTimeMillis()
      if (prefs.getInt("version", -1) == code &&
          now - prefs.getLong("shown", 0L) in 0L until 86400000L) return@addOnCompleteListener
      try {
        if (play.startUpdateFlowForResult(info, current, options, 48172)) {
          prefs.edit().putInt("version", code).putLong("shown", now).apply()
        }
      } catch (error: Exception) {
        Log.w("GoPlanUpdates", "No se pudo iniciar la actualización", error)
      }
    }
  }

  private fun offerRestart() {
    val play = manager ?: return
    val activity = activeActivity() ?: return
    if (dialog?.isShowing == true || System.currentTimeMillis() < postponedUntil) return
    dialog = AlertDialog.Builder(activity)
      .setTitle("Actualización lista")
      .setMessage("Reinicia GoPlan para instalar la nueva versión.")
      .setNegativeButton("Más tarde", null)
      .setPositiveButton("Reiniciar") { _, _ ->
        play.completeUpdate().addOnFailureListener {
          Log.w("GoPlanUpdates", "No se pudo instalar la actualización", it)
        }
      }
      .setOnDismissListener {
        postponedUntil = System.currentTimeMillis() + 3600000L
        dialog = null
      }
      .show()
  }
}
