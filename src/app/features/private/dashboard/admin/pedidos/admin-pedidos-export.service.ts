import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PedidoDetalle } from '../../../../../core/services/pedidos.service';
import { NotificacionService } from '../../../../../core/services/notificacion.service';
import { formatearFecha } from '../../../../../core/utils/date-utils';

export interface FiltrosExportacionPedidos {
  busqueda?: string;
  estado?: string;
  fechaDesde?: string;
  fechaHasta?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AdminPedidosExportService {

  constructor(private notificacionService: NotificacionService) {}

  /**
   * Exporta los pedidos filtrados a un libro Excel (.xlsx) con dos hojas:
   * - Resumen Pedidos (con fila de totales)
   * - Detalle Productos (una fila por ítem de pedido)
   */
  exportarExcel(pedidos: PedidoDetalle[], _filtros?: FiltrosExportacionPedidos): boolean {
    if (!pedidos || pedidos.length === 0) {
      this.notificacionService.mostrarAdvertencia(
        'No hay pedidos que coincidan con los filtros actuales para exportar.',
        'Sin pedidos para exportar'
      );
      return false;
    }

    const workbook = this.construirWorkbookExcel(pedidos);
    const fechaArchivo = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `Pedidos_PetsSecretz_${fechaArchivo}.xlsx`);

    this.notificacionService.mostrarExito(
      `Se exportaron ${pedidos.length} pedido(s) en formato Excel.`,
      'Exportación Excel completada'
    );
    return true;
  }

  /**
   * Construye el workbook de Excel para facilitar pruebas unitarias y reutilización.
   */
  construirWorkbookExcel(pedidos: PedidoDetalle[]): XLSX.WorkBook {
    const filasResumen: Record<string, string | number>[] = pedidos.map(pedido => {
      const detalles = pedido.detalles || [];
      const cantidadItems = detalles.reduce((sum, item) => sum + Number(item.cantidad || 0), 0);
      const resumenProductos = detalles
        .map(item => `${item.productoNombre} (x${item.cantidad})`)
        .join(', ');

      return {
        'Código': pedido.codigo || `PED-${pedido.id}`,
        'ID': pedido.id,
        'Fecha Pedido': formatearFecha(pedido.fechaPedido) || 'Sin fecha',
        'Cliente': pedido.usuarioNombre || 'Sin nombre',
        'Email': pedido.usuarioEmail || 'Sin email',
        'Teléfono': pedido.telefonoContacto || 'Sin teléfono',
        'Dirección': pedido.direccion || '',
        'Ciudad': pedido.ciudad || '',
        'Método de Pago': this.formatearTexto(pedido.metodoPago),
        'Estado': this.formatearEstado(pedido.estado),
        'Fecha Entrega': pedido.fechaEntrega ? formatearFecha(pedido.fechaEntrega) : 'Por definir',
        'Cant. Ítems': cantidadItems,
        'Productos': resumenProductos || 'Sin productos',
        'Subtotal (S/)': this.redondearMoneda(pedido.subtotal),
        'Envío (S/)': this.redondearMoneda(pedido.envio),
        'Total (S/)': this.redondearMoneda(pedido.total)
      };
    });

    const totalSubtotal = this.redondearMoneda(pedidos.reduce((acc, p) => acc + Number(p.subtotal || 0), 0));
    const totalEnvio = this.redondearMoneda(pedidos.reduce((acc, p) => acc + Number(p.envio || 0), 0));
    const totalGeneral = this.redondearMoneda(pedidos.reduce((acc, p) => acc + Number(p.total || 0), 0));
    const totalItems = pedidos.reduce(
      (acc, p) => acc + (p.detalles || []).reduce((s, d) => s + Number(d.cantidad || 0), 0),
      0
    );

    filasResumen.push({
      'Código': 'TOTALES',
      'ID': '',
      'Fecha Pedido': '',
      'Cliente': `${pedidos.length} pedido(s)`,
      'Email': '',
      'Teléfono': '',
      'Dirección': '',
      'Ciudad': '',
      'Método de Pago': '',
      'Estado': '',
      'Fecha Entrega': '',
      'Cant. Ítems': totalItems,
      'Productos': '',
      'Subtotal (S/)': totalSubtotal,
      'Envío (S/)': totalEnvio,
      'Total (S/)': totalGeneral
    });

    const filasDetalle: Record<string, string | number>[] = [];
    pedidos.forEach(pedido => {
      (pedido.detalles || []).forEach(item => {
        const subtotalItem = item.subtotal ?? (Number(item.cantidad || 0) * Number(item.precioUnitario || 0));
        filasDetalle.push({
          'Código Pedido': pedido.codigo || `PED-${pedido.id}`,
          'Fecha Pedido': formatearFecha(pedido.fechaPedido) || 'Sin fecha',
          'Cliente': pedido.usuarioNombre || 'Sin nombre',
          'Estado': this.formatearEstado(pedido.estado),
          'Producto': item.productoNombre || 'Producto',
          'Cantidad': Number(item.cantidad || 0),
          'Precio Unitario (S/)': this.redondearMoneda(item.precioUnitario),
          'Subtotal Línea (S/)': this.redondearMoneda(subtotalItem)
        });
      });
    });

    const wsResumen = XLSX.utils.json_to_sheet(filasResumen);
    wsResumen['!cols'] = this.calcularAnchosColumnas(filasResumen);

    const wsDetalle = XLSX.utils.json_to_sheet(
      filasDetalle.length > 0
        ? filasDetalle
        : [{ 'Mensaje': 'No hay ítems de productos en los pedidos seleccionados.' }]
    );
    wsDetalle['!cols'] = this.calcularAnchosColumnas(filasDetalle.length > 0 ? filasDetalle : []);

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, wsResumen, 'Resumen Pedidos');
    XLSX.utils.book_append_sheet(workbook, wsDetalle, 'Detalle Productos');

    return workbook;
  }

  /**
   * Exporta los pedidos filtrados a un reporte PDF en orientación horizontal (A4).
   */
  exportarPdf(pedidos: PedidoDetalle[], filtros?: FiltrosExportacionPedidos): boolean {
    if (!pedidos || pedidos.length === 0) {
      this.notificacionService.mostrarAdvertencia(
        'No hay pedidos que coincidan con los filtros actuales para exportar.',
        'Sin pedidos para exportar'
      );
      return false;
    }

    const doc = this.construirDocumentoPdf(pedidos, filtros);
    const fechaArchivo = new Date().toISOString().split('T')[0];
    doc.save(`Reporte_Pedidos_PetsSecretz_${fechaArchivo}.pdf`);

    this.notificacionService.mostrarExito(
      `Se generó el reporte PDF con ${pedidos.length} pedido(s).`,
      'Exportación PDF completada'
    );
    return true;
  }

  construirDocumentoPdf(pedidos: PedidoDetalle[], filtros?: FiltrosExportacionPedidos): jsPDF {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const azulPrimario: [number, number, number] = [26, 78, 141];
    const textoOscuro: [number, number, number] = [30, 41, 59];
    const grisTexto: [number, number, number] = [100, 116, 139];

    // Encabezado
    doc.setFillColor(azulPrimario[0], azulPrimario[1], azulPrimario[2]);
    doc.rect(0, 0, pageWidth, 24, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('PETS SECRETZ — REPORTE DE PEDIDOS', 14, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Panel Administrativo de Tienda', 14, 18);
    doc.text(
      `Generado: ${new Date().toLocaleDateString('es-ES')} ${new Date().toLocaleTimeString('es-ES')}`,
      pageWidth - 14,
      15,
      { align: 'right' }
    );

    // Filtros aplicados y resumen
    const resumenFiltros = this.construirTextoFiltros(filtros);
    doc.setTextColor(grisTexto[0], grisTexto[1], grisTexto[2]);
    doc.setFontSize(8.5);
    doc.text(`Filtros aplicados: ${resumenFiltros}`, 14, 31);

    const totalMonto = pedidos.reduce((sum, p) => sum + Number(p.total || 0), 0);
    const entregados = pedidos.filter(p => (p.estado || '').toLowerCase() === 'entregado').length;
    const pendientes = pedidos.filter(p => (p.estado || '').toLowerCase() === 'pendiente').length;

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 34, pageWidth - 28, 11, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 34, pageWidth - 28, 11, 2, 2, 'S');

    doc.setTextColor(textoOscuro[0], textoOscuro[1], textoOscuro[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`Total Pedidos: ${pedidos.length}`, 18, 41);
    doc.text(`Pendientes: ${pendientes}`, 75, 41);
    doc.text(`Entregados: ${entregados}`, 130, 41);
    doc.setTextColor(azulPrimario[0], azulPrimario[1], azulPrimario[2]);
    doc.text(`Importe Total: S/ ${totalMonto.toFixed(2)}`, pageWidth - 18, 41, { align: 'right' });

    // Tabla de pedidos
    const rows = pedidos.map(pedido => {
      const productosResumen = (pedido.detalles || [])
        .map(d => `${d.productoNombre} x${d.cantidad}`)
        .join(', ');

      return [
        pedido.codigo || `PED-${pedido.id}`,
        formatearFecha(pedido.fechaPedido) || '-',
        `${pedido.usuarioNombre || 'Sin nombre'}\n${pedido.usuarioEmail || ''}`.trim(),
        this.formatearTexto(pedido.metodoPago),
        this.formatearEstado(pedido.estado),
        pedido.fechaEntrega ? formatearFecha(pedido.fechaEntrega) : 'Por definir',
        productosResumen || 'Sin productos',
        `S/ ${Number(pedido.total || 0).toFixed(2)}`
      ];
    });

    autoTable(doc, {
      startY: 49,
      head: [['Código', 'Fecha', 'Cliente', 'Pago', 'Estado', 'Entrega', 'Productos', 'Total']],
      body: rows,
      theme: 'grid',
      headStyles: {
        fillColor: azulPrimario,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        halign: 'center'
      },
      bodyStyles: {
        textColor: textoOscuro,
        fontSize: 8,
        valign: 'middle'
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      columnStyles: {
        0: { cellWidth: 26, halign: 'center' },
        1: { cellWidth: 22, halign: 'center' },
        2: { cellWidth: 48 },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 24, halign: 'center' },
        5: { cellWidth: 24, halign: 'center' },
        6: { cellWidth: 'auto' },
        7: { cellWidth: 24, halign: 'right', fontStyle: 'bold' }
      },
      margin: { left: 14, right: 14, bottom: 18 }
    });

    const totalPages = doc.getNumberOfPages();
    const pageHeight = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(grisTexto[0], grisTexto[1], grisTexto[2]);
      doc.text('Pets Secretz - Reporte Administrativo de Pedidos', 14, pageHeight - 8);
      doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
    }

    return doc;
  }

  private construirTextoFiltros(filtros?: FiltrosExportacionPedidos): string {
    if (!filtros) return 'Todos los pedidos';
    const partes: string[] = [];
    if (filtros.busqueda?.trim()) partes.push(`Búsqueda: "${filtros.busqueda.trim()}"`);
    if (filtros.estado) partes.push(`Estado: ${this.formatearEstado(filtros.estado)}`);
    if (filtros.fechaDesde) partes.push(`Desde: ${formatearFecha(filtros.fechaDesde)}`);
    if (filtros.fechaHasta) partes.push(`Hasta: ${formatearFecha(filtros.fechaHasta)}`);
    return partes.length > 0 ? partes.join(' | ') : 'Todos los pedidos';
  }

  private calcularAnchosColumnas(filas: Record<string, string | number>[]): XLSX.ColInfo[] {
    if (!filas || filas.length === 0) return [{ wch: 45 }];
    const headers = Object.keys(filas[0]);
    return headers.map(header => {
      const maxContenido = filas.reduce((max, fila) => {
        const val = fila[header] !== undefined && fila[header] !== null ? String(fila[header]) : '';
        return Math.max(max, val.length);
      }, header.length);
      return { wch: Math.min(Math.max(maxContenido + 3, 12), 48) };
    });
  }

  private redondearMoneda(valor: number | undefined | null): number {
    return Number(Number(valor || 0).toFixed(2));
  }

  private formatearEstado(estado?: string): string {
    if (!estado) return 'Pendiente';
    const limpio = estado.replace(/_/g, ' ').trim();
    return limpio.charAt(0).toUpperCase() + limpio.slice(1).toLowerCase();
  }

  private formatearTexto(valor?: string): string {
    if (!valor) return '-';
    return valor.charAt(0).toUpperCase() + valor.slice(1).toLowerCase();
  }
}
