import { Icon } from '../Icon'
import { Bar, InstallRow } from '../shell'

export function More() {
  return (
    <>
      <Bar title="More" />
      <div className="page narrow">
        <section className="group">
          <ul className="rows">
            <li><a className="row" href="#/reports"><Icon name="reports" /><span><strong>Reports</strong><small>By material, by month, and the page to print</small></span><Icon name="next" /></a></li>
            <li><a className="row" href="#/settings"><Icon name="settings" /><span><strong>Settings</strong><small>Prices, backup and the name of the waste bank</small></span><Icon name="next" /></a></li>
          </ul>
        </section>
        <InstallRow />
        <p className="hint">The book stays on this device and works without internet.</p>
      </div>
    </>
  )
}
