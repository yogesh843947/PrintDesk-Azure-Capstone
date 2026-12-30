output "vm_name" {
  value = azurerm_linux_virtual_machine.printdesk_vm.name
}

output "vm_id" {
  value = azurerm_linux_virtual_machine.printdesk_vm.id
}

output "public_ip" {
  value = azurerm_public_ip.printdesk_ip.ip_address
}

output "private_ip" {
  value = azurerm_network_interface.printdesk_nic.private_ip_address
}

output "resource_group_name" {
  value = data.azurerm_resource_group.printdesk.name
}

output "vnet_name" {
  value = azurerm_virtual_network.printdesk_vnet.name
}
